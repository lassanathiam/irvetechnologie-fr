import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normaliserHeure } from "./creneau";
import { estDoublon } from "./doublons-import";
import { actionDepot, complementsFiche, DELAI_REPRISE_LECTURE_MS, depotConcerne, rdvCreable, reponseLecture, type RdvCree, type RdvLu, type ResultatLecture } from "./lecture-depot";
import { creerNotification } from "./notifications.server";
import { detecterReseauClient, nomReseauClient } from "./reseau-client";
import { telephoneClient } from "./telephone-client";
import { dateParisImport } from "./transmissions-partenaires";

type Db = typeof supabaseAdmin;

const TYPES = ["visite", "installation", "maintenance", "sav", "controle"] as const;
const chaine = { type: ["string", "null"] } as const;
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["genre", "resume", "rdv"],
  properties: {
    genre: { type: "string", enum: ["planning", "fiche", "autre"] },
    resume: { type: "string" },
    rdv: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["client_nom", "client_telephone", "client_email", "adresse", "cp_ville", "date_debut", "creneau_fin", "type", "designation", "numero_dossier", "notes", "reseau_client"],
        properties: {
          client_nom: chaine, client_telephone: chaine, client_email: chaine, adresse: chaine, cp_ville: chaine, date_debut: chaine, creneau_fin: chaine,
          type: { type: "string", enum: [...TYPES] }, designation: chaine, numero_dossier: chaine, notes: chaine, reseau_client: chaine,
        },
      },
    },
  },
} as const;

const CONSIGNE = `Tu lis un document déposé par un donneur d'ordre (bornes de recharge, électricité, télécom) pour l'entreprise IRVE Technologie, qui intervient en sous-traitance.
Indique "genre" : "planning" si le document liste une ou plusieurs interventions à réaliser (tableau, liste, capture d'agenda, ordre d'intervention daté) ; "fiche" s'il décrit un seul chantier (fiche technique, bon de commande, compte rendu de visite, devis) ; "autre" sinon.
Dans "rdv", mets UNE entrée par intervention ou par chantier décrit, sans en oublier et sans en inventer. Pour chacune, relève sans jamais les manquer quand ils sont écrits :
- client_nom : le client final chez qui l'on intervient (personne, enseigne ou site), jamais le donneur d'ordre ni IRVE Technologie ;
- adresse : numéro et rue du lieu d'intervention ; cp_ville : code postal et ville ;
- date_debut : "AAAA-MM-JJTHH:mm" à l'heure écrite dans le document ; "AAAA-MM-JJ" si seule la date est écrite ; null si aucune date ;
- creneau_fin : "HH:mm" quand une plage est donnée (ex. « 14h-16h », « entre 8h et 10h »), sinon null ;
- client_telephone et client_email du client final uniquement ; type parmi installation, maintenance, sav, visite, controle ;
- designation : matériel ou prestation en quelques mots ; numero_dossier : numéro de commande, de ticket ou de dossier ;
- reseau_client : enseigne ou opérateur pour lequel le donneur d'ordre travaille, s'il est écrit ; notes : accès, contact sur place, consignes utiles.
Mets null pour toute information absente. "resume" : deux phrases au plus, en français, disant ce qu'est le document et ce qu'il demande.`;

const s = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function base64(octets: Uint8Array) {
  let binaire = "";
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return btoa(binaire);
}

async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(`https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(query)}`, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const json = (await res.json()) as { features?: Array<{ geometry?: { coordinates?: [number, number] } }> };
    const c = json.features?.[0]?.geometry?.coordinates;
    return c ? { lng: c[0], lat: c[1] } : null;
  } catch {
    return null;
  }
}

function messageErreur(e: unknown) {
  if (e instanceof GatewayError) {
    console.error("Lecture automatique du dépôt :", JSON.stringify(e.toJSON()));
    if (e.httpStatus === 402) return "Crédits de lecture épuisés : rechargez-les puis relancez la lecture.";
    if (e.httpStatus === 429) return "Trop de lectures en même temps : relancez dans une minute.";
    return "Le service de lecture n'a pas répondu : relancez la lecture.";
  }
  console.error("Lecture automatique du dépôt :", e);
  return e instanceof Error && e.message.length < 200 ? e.message : "Lecture impossible.";
}

type Lecture = { genre: ResultatLecture["genre"]; resume: string; rdv: RdvLu[] };

async function lireAvecIA(nom: string, mime: string, octets: Uint8Array | null, texte: string | null): Promise<Lecture> {
  const jour = new Date().toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const debut = { type: "input_text" as const, text: `${CONSIGNE}\nDate du jour : ${jour} (heure de Paris). Si l'année n'est pas écrite, prends la prochaine date correspondante.\nNom du fichier : ${nom}` };
  const piece = texte
    ? { type: "input_text" as const, text: `Contenu du document :\n${texte.slice(0, 200_000)}` }
    : octets && mime === "application/pdf"
      ? { type: "input_file" as const, filename: nom, file_data: `data:application/pdf;base64,${base64(octets)}` }
      : octets && /^image\/(jpeg|png|webp)$/.test(mime)
        ? { type: "input_image" as const, detail: "high" as const, image_url: `data:${mime};base64,${base64(octets)}` }
        : null;
  if (!piece) throw new Error("Ce format ne peut pas être lu automatiquement : ouvrez le document depuis un ordinateur ou traitez-le à la main.");
  const flux = await streamResponse({
    model: "openai/gpt-6-astra",
    reasoning: { effort: "low" },
    input: [{ role: "user", content: [debut, piece] }],
    text: { format: { type: "json_schema", name: "lecture_depot", strict: true, schema: SCHEMA } },
  });
  let sortie = "";
  for await (const ev of flux) if (ev.type === "response.output_text.delta") sortie += ev.delta;
  let o: Record<string, unknown>;
  try { o = JSON.parse(sortie) as Record<string, unknown>; } catch { throw new Error("Le document n'a pas pu être lu : essayez une image plus nette."); }
  const rdv: RdvLu[] = (Array.isArray(o["rdv"]) ? o["rdv"] : []).slice(0, 100).map((x) => {
    const r = (x ?? {}) as Record<string, unknown>;
    const date = s(r["date_debut"], 40);
    const type = s(r["type"], 20);
    return {
      client_nom: s(r["client_nom"], 160),
      client_telephone: telephoneClient(s(r["client_telephone"], 40)),
      client_email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s(r["client_email"], 255) ?? "") ? s(r["client_email"], 255) : null,
      adresse: s(r["adresse"], 300),
      cp_ville: s(r["cp_ville"], 160),
      date_debut: date && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(date) ? date.slice(0, 16) : date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      creneau_fin: normaliserHeure(r["creneau_fin"]),
      type: (TYPES as readonly string[]).includes(type ?? "") ? (type as RdvLu["type"]) : "installation",
      designation: s(r["designation"], 200),
      numero_dossier: s(r["numero_dossier"], 160),
      notes: s(r["notes"], 2000),
      reseau_client: nomReseauClient(r["reseau_client"]) ?? detecterReseauClient(s(r["designation"], 200), s(r["notes"], 2000)),
    };
  });
  return { genre: o["genre"] === "planning" || o["genre"] === "fiche" ? o["genre"] : "autre", resume: s(o["resume"], 2000) ?? "", rdv };
}

/** Date lue (heure de Paris) → instant enregistré ; une date sans heure est placée à 08:00, heure à confirmer. */
function instant(date: string | null) {
  if (!date) return { iso: null, sansHeure: false };
  const sansHeure = date.length === 10;
  return { iso: dateParisImport(sansHeure ? `${date}T08:00` : date), sansHeure };
}

/**
 * Lit un document confié à l'entreprise puis agit : un planning crée ses rendez-vous (nouveaux uniquement),
 * une fiche est rangée sur son chantier et ne complète que les champs vides. Une seule lecture à la fois par document.
 */
export async function lireDepot(db: Db, id: string, opts: { partenaireId?: string; texte?: string | null; relire?: boolean }) {
  const t = await db.from("partenaire_transmissions").select("id,partenaire_id,nature,nom,path,mime,commentaire,rendezvous_id,statut,mode_integration,interne_partenaire,lecture_statut,lecture_at,partenaires(nom,owner_user_id)").eq("id", id).maybeSingle();
  if (t.error || !t.data || (opts.partenaireId && t.data.partenaire_id !== opts.partenaireId)) throw new Error("Document non accessible.");
  const depot = t.data;
  // Un bon de commande n'est jamais lu par l'IA : il se rapproche dans « Bons de commande ».
  if (depot.nature === "commande" || !depotConcerne(depot)) return { lu: false as const };
  const limite = new Date(Date.now() - DELAI_REPRISE_LECTURE_MS).toISOString();
  const libre = opts.relire ? `lecture_statut.is.null,lecture_statut.neq.en_cours,lecture_at.lt.${limite}` : `lecture_statut.is.null,and(lecture_statut.eq.en_cours,lecture_at.lt.${limite})`;
  const prise = await db.from("partenaire_transmissions").update({ lecture_statut: "en_cours", lecture_at: new Date().toISOString() }).eq("id", id).eq("statut", "en_attente").or(libre).select("id").maybeSingle();
  if (prise.error || !prise.data) return { lu: false as const };

  const partenaire = depot.partenaires;
  const nomPartenaire = partenaire?.nom ?? "Partenaire";
  const lien = `/documents-recus/${id}`;
  const echec = async (message: string) => {
    const resultat: ResultatLecture = { genre: "autre", resume: "", crees: [], existants: [], incomplets: [], completes: [], erreur: message };
    await db.from("partenaire_transmissions").update({ lecture_statut: "echec", lecture_at: new Date().toISOString(), lecture_resultat: resultat }).eq("id", id);
    await creerNotification(db, { type: "partenaire_dossier", titre: `${nomPartenaire} : document à traiter à la main`, message: `${depot.nom} — ${message}`, lien, meta: { transmission_id: id } });
    return { lu: true as const, resultat };
  };

  let lecture: Lecture;
  try {
    let octets: Uint8Array | null = null;
    let texte = opts.texte?.trim() || null;
    if (!texte) {
      const fichier = await db.storage.from("documents").download(depot.path);
      if (fichier.error) throw new Error("Original introuvable.");
      octets = new Uint8Array(await fichier.data.arrayBuffer());
      if (depot.mime === "text/csv" || depot.mime === "text/plain") {
        try { texte = new TextDecoder("utf-8", { fatal: true }).decode(octets); } catch { texte = new TextDecoder("windows-1252").decode(octets); }
      }
    }
    lecture = await lireAvecIA(depot.nom, depot.mime ?? "", octets, texte);
  } catch (e) {
    return echec(messageErreur(e));
  }

  const action = actionDepot(depot.nature, depot.rendezvous_id, lecture.rdv);
  const resultat: ResultatLecture = { genre: lecture.genre, resume: lecture.resume, crees: [], existants: [], incomplets: [], completes: [], erreur: null };

  if (action === "creer_rdv") {
    const q = await db.from("rendezvous").select("id,client_nom,adresse,client_telephone,user_id,statut").eq("partenaire_id", depot.partenaire_id).eq("interne_partenaire", false).limit(5000);
    if (q.error) return echec("Lecture du planning existant impossible.");
    const auteurs = [...new Set((q.data ?? []).map((r) => r.user_id).filter((u): u is string => Boolean(u)))];
    const auteur = partenaire?.owner_user_id ?? (auteurs.length === 1 ? auteurs[0] : null);
    if (!auteur) return echec("Ce partenaire n'a pas encore de responsable dans l'équipe : créez les rendez-vous depuis le Planning.");
    const connus: { client_nom: string | null; adresse: string | null; client_telephone: string | null }[] = (q.data ?? []).filter((r) => r.statut !== "annule");
    for (const l of lecture.rdv) {
      const etiquette = [l.client_nom, l.adresse, l.cp_ville].filter(Boolean).join(" — ") || "Ligne sans nom ni adresse";
      if (!rdvCreable(l)) { resultat.incomplets.push(etiquette); continue; }
      if (connus.some((r) => estDoublon(l, r))) { resultat.existants.push(etiquette); continue; }
      const { iso, sansHeure } = instant(l.date_debut);
      const geo = await geocode([l.adresse, l.cp_ville].filter(Boolean).join(" "));
      const nouveau: RdvCree = { id: crypto.randomUUID(), client_nom: l.client_nom!, adresse: l.adresse!, cp_ville: l.cp_ville, date_debut: iso, creneau_fin: iso ? l.creneau_fin : null };
      const ins = await db.from("rendezvous").insert({
        id: nouveau.id, user_id: auteur, partenaire_id: depot.partenaire_id, partenaire: nomPartenaire, origine: "sous_traitance", interne_partenaire: false,
        client_nom: nouveau.client_nom, adresse: nouveau.adresse, cp_ville: l.cp_ville, client_telephone: l.client_telephone, client_email: l.client_email,
        date_debut: iso ?? new Date().toISOString(), date_a_confirmer: !iso, creneau_fin: nouveau.creneau_fin, reseau_client: l.reseau_client, designation: l.designation,
        titre: l.designation ?? `Intervention ${nomPartenaire}`, type: l.type,
        notes: [l.numero_dossier ? `Dossier : ${l.numero_dossier}` : null, sansHeure ? "Heure à confirmer (seule la date était écrite)." : null, l.notes, `Créé par lecture automatique du document « ${depot.nom} ».`].filter(Boolean).join("\n"),
        statut: "planifie", statut_facturation: "a_facturer", duree_min: 120, montant_ht: 0, lat: geo?.lat ?? null, lng: geo?.lng ?? null,
      });
      if (ins.error) { console.error("Création du rendez-vous lu :", ins.error.message); resultat.incomplets.push(`${etiquette} (création refusée)`); continue; }
      connus.push({ client_nom: nouveau.client_nom, adresse: nouveau.adresse, client_telephone: l.client_telephone });
      resultat.crees.push(nouveau);
    }
  }

  if (action === "ranger_fiche" && depot.rendezvous_id) {
    const fiche = await db.from("rendezvous_fiches").insert({ id, rendezvous_id: depot.rendezvous_id, nom: depot.nom, path: depot.path, mime: depot.mime, resume: [depot.commentaire, lecture.resume].filter(Boolean).join(" — ").slice(0, 2000) || null, created_by: partenaire?.owner_user_id ?? null });
    if (fiche.error && fiche.error.code !== "23505") return echec("La fiche n'a pas pu être rangée sur le chantier.");
    const lu = lecture.rdv[0];
    const c = await db.from("rendezvous").select("client_telephone,client_email,cp_ville,designation,reseau_client,creneau_fin,date_a_confirmer,statut").eq("id", depot.rendezvous_id).eq("partenaire_id", depot.partenaire_id).maybeSingle();
    if (lu && c.data && lecture.rdv.length === 1) {
      const { maj, libelles } = complementsFiche(c.data, lu);
      const { date_debut_paris, ...champs } = maj;
      const { iso } = instant(date_debut_paris ?? null);
      const ecriture = { ...champs, ...(iso ? { date_debut: iso, date_a_confirmer: false } : {}) };
      const retenus = iso || !date_debut_paris ? libelles : libelles.filter((x) => x !== "date et heure du rendez-vous");
      if (Object.keys(ecriture).length) {
        const up = await db.from("rendezvous").update(ecriture).eq("id", depot.rendezvous_id);
        if (!up.error) resultat.completes = retenus;
      }
    }
  }

  const traite = action === "ranger_fiche" || (action === "creer_rdv" && resultat.crees.length + resultat.existants.length > 0);
  const maintenant = new Date().toISOString();
  await db.from("partenaire_transmissions").update({
    lecture_statut: "faite", lecture_at: maintenant, lecture_resultat: resultat,
    ...(traite ? { statut: "traite", reponse: reponseLecture(resultat, action), traite_at: maintenant } : {}),
  }).eq("id", id);

  const heure = (iso: string | null) => (iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "date à confirmer");
  const titre = action === "creer_rdv" && resultat.crees.length
    ? `${nomPartenaire} : planning lu — ${resultat.crees.length} rendez-vous créé(s)`
    : action === "ranger_fiche" ? `${nomPartenaire} : fiche lue et rangée sur le chantier`
    : traite ? `${nomPartenaire} : planning lu — rendez-vous déjà au planning` : `${nomPartenaire} : document lu, à traiter à la main`;
  const aLaMain = resultat.incomplets.length ? ` ; ${resultat.incomplets.length} ligne(s) à créer à la main` : "";
  const message = resultat.crees.length ? `${resultat.crees.slice(0, 6).map((r) => `${r.client_nom} · ${heure(r.date_debut)}`).join(" ; ")}${aLaMain}` : lecture.resume || depot.nom;
  await creerNotification(db, { type: "partenaire_dossier", titre, message, lien, meta: { transmission_id: id } });
  return { lu: true as const, resultat };
}
