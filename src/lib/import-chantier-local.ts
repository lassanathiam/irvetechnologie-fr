import type { RdvExtrait } from "./import-rdv.functions";
import type { FicheExtraite } from "./fiches-techniques.functions";
import { detecterReseauClient } from "./reseau-client";
import { nettoyerTexteLu } from "./doublons-import";
import { premierTelephoneClient } from "./telephone-client";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const mois = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const pad = (n: number) => String(n).padStart(2, "0");
export function heureImport(texte: string): string | null {
  const m = texte.trim().match(/^(\d{1,2})\s*[hH:.]\s*(\d{2})?$/);
  if (!m || Number(m[1]) > 23 || Number(m[2] ?? 0) > 59) return null;
  return `${pad(Number(m[1]))}:${pad(Number(m[2] ?? 0))}`;
}

export function dateLocaleImport(texte: string, maintenant = new Date()): string | null {
  const t = norm(texte).replace(/\b(\d{1,2})\s*h\s*(\d{2})\b/g, "$1:$2").replace(/(?:\+33\s?|\b0)[1-9](?:[ .-]?\d{2}){4}\b/g, " ");
  const iso = t.match(/\b(20\d{2})-(\d{2})-(\d{2})(?:t|\s)+(\d{1,2}):(\d{2})/);
  const fr = t.match(/\b(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}|\d{2}))?\b/);
  const longue = t.match(new RegExp(`\\b(\\d{1,2})\\s+(${mois.join("|")})(?:\\s+(20\\d{2}))?\\b`));
  const heure = t.match(/\b(\d{1,2})\s*[h:]\s*(\d{2})?\b/);
  if (!iso && !fr && !longue) return null;
  if (!iso && !heure) return null;
  const jour = Number(iso?.[3] ?? fr?.[1] ?? longue?.[1]);
  const m = iso ? Number(iso[2]) : fr ? Number(fr[2]) : mois.indexOf(longue?.[2] ?? "") + 1;
  const explicite = iso?.[1] ?? fr?.[3] ?? longue?.[3];
  let annee = explicite ? Number(explicite.length === 2 ? `20${explicite}` : explicite) : maintenant.getFullYear();
  const h = Number(iso?.[4] ?? heure?.[1]);
  const minute = Number(iso?.[5] ?? heure?.[2] ?? 0);
  if (h > 23 || minute > 59 || m < 1 || m > 12 || jour < 1) return null;
  const valid = (a: number) => new Date(a, m - 1, jour).getMonth() === m - 1 && new Date(a, m - 1, jour).getDate() === jour;
  if (!valid(annee)) return null;
  if (!explicite && new Date(annee, m - 1, jour, h, minute) < maintenant) annee++;
  if (!valid(annee)) return null;
  return `${annee}-${pad(m)}-${pad(jour)}T${pad(h)}:${pad(minute)}`;
}

function valeur(texte: string, labels: string): string | null {
  const re = new RegExp(`(?:^|[\\n;|]|\\s[—–]\\s)\\s*(?:${labels})\\s*[:=]\\s*([^\\n;|]+)`, "im");
  return texte.match(re)?.[1]?.split(/\s[—–]\s/)[0]?.trim() || null;
}

// Personne qui a fait la visite technique (technicien, chargé d'affaires…) : jamais prise pour le client.
const RE_ROLE_TECH = new RegExp(
  String.raw`(?:^|[;|—–]\s*|\s)(?:nom\s+(?:du|de\s+l')\s*)?(?:technicien(?:ne)?|intervenant(?:e)?|visiteur|auteur(?:\s+de\s+la\s+visite)?|charg[ée]e?\s+d'affaires?|conducteur\s+de\s+travaux|commercial(?:e)?|contr[ôo]leur)(?:\s+(?:vt|visite|terrain|technique))?\s*(?:[:=]\s*(.*)|$)`,
  "i",
);
const RE_PAR_TECH = /(?:(?:visite(?:\s+technique)?|vt)\s+(?:r[ée]alis[ée]e?|effectu[ée]e?|faite)|r[ée]alis[ée]e?|effectu[ée]e?|r[ée]dig[ée]e?)\s+par\s*[:=]?\s*(.+)/i;

/** Keeps a short person name; sentences, numbers and emails are rejected so a paragraph never becomes a name. */
export function nomPersonne(v: string | null | undefined): string | null {
  const t = (v ?? "").split(/[,;|—–(]|\s(?:t[ée]l|tel|mail|email|portable)\b|\s(?:\+33|0[1-9])|\s(?:le|du|en date du)\s+\d/i)[0]?.replace(/[.:]+$/, "").trim() ?? "";
  if (!t || /\d|@/.test(t)) return null;
  const mots = t.split(/\s+/);
  if (mots.length > 5 || t.length > 70) return null;
  return t;
}

/** Splits the technical visitor's lines from the rest, so client fields are read only from the remaining text. */
export function separerTechnicien(texte: string): { technicien: string | null; reste: string } {
  const lignes = texte.split("\n");
  const reste: string[] = [];
  let technicien: string | null = null;
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i] ?? "";
    const m = l.match(RE_ROLE_TECH) ?? l.match(RE_PAR_TECH);
    if (!m) { reste.push(l); continue; }
    const avant = l.slice(0, m.index ?? 0).replace(/[\s;|—–-]+$/, "");
    let nom = nomPersonne(m[1]);
    if (!m[1]?.trim()) {
      // Rubrique « Technicien » suivie de lignes Nom / Prénom / Tél.
      const parts: string[] = [];
      while (i + 1 < lignes.length && /^\s*(?:nom|pr[ée]nom|t[ée]l[ée]?phone|t[ée]l|portable|e-?mail|soci[ée]t[ée])\b/i.test(lignes[i + 1] ?? "")) {
        const v = (lignes[i + 1] ?? "").match(/^\s*(nom|pr[ée]nom)\s*[:=]\s*(.+)$/i);
        if (v) parts.push(v[2]!.trim());
        i++;
      }
      nom = nomPersonne(parts.join(" "));
    }
    technicien ??= nom;
    if (avant.trim()) reste.push(avant);
  }
  return { technicien, reste: reste.join("\n") };
}

const RE_REMARQUES = /(?:^|[\n;|])\s*(remarques?|observations?|commentaires?|acc[èe]s|contact sur place|informations? compl[ée]mentaires?|infos?|notes?|consignes?|particularit[ée]s?)\s*[:=]\s*([^\n;|]+)/gi;

/** Short useful remarks only (access, comments…), never the whole document copied into the dossier. */
export function remarquesUtiles(texte: string): string | null {
  const vus = new Set<string>();
  const out: string[] = [];
  for (const m of texte.matchAll(RE_REMARQUES)) {
    const v = m[2]!.trim().slice(0, 200);
    const cle = v.toLowerCase();
    if (v.length < 2 || vus.has(cle)) continue;
    vus.add(cle);
    out.push(`${m[1]!.charAt(0).toUpperCase()}${m[1]!.slice(1).toLowerCase()} : ${v}`);
  }
  return out.join("\n").slice(0, 600) || null;
}

const RE_REFERENCE = /\b[A-Z]{2,4}\d{5,9}\b/;
const RE_RUBRIQUE = /^[\s|\[\]_.'‘’-]*(client|nom du client|b[ée]n[ée]ficiaire|adresse(?: du chantier| d'intervention)?|t[ée]l[ée]phone|t[ée]l\.?|portable|mail|e-?mail|courriel|date d'intervention|intervention|mat[ée]riel|d[ée]signation|type de pose|r[ée]f[ée]rence|n[°o] ?dossier)\s+(?![:=])(\S.*?)[\s|\\\[\]]*$/i;

/** Fiches en tableau lues en photo (« Client   Jean Dupont », sans deux-points) : chaque rubrique redevient « Libellé : valeur ». */
export function rubriquesTableau(texte: string): string {
  const lignes = texte.split("\n");
  const lues = lignes.map((l) => {
    if (/[\t;]/.test(l)) return null;
    const m = l.match(RE_RUBRIQUE);
    if (!m?.[1] || !m[2]) return null;
    // « Client Adresse Ville » est une ligne de titres de colonnes, pas une rubrique.
    if (colonneImport(m[2].split(/\s+/)[0] ?? "")) return null;
    const libelle = /^intervention$/i.test(m[1]) ? "Date d'intervention" : m[1];
    return `${libelle} : ${m[2].replace(/\s*@\s*/g, "@")}`;
  });
  // Une ligne isolée peut être une phrase ; trois rubriques au moins signalent une fiche.
  if (lues.filter(Boolean).length < 3) return texte;
  return lignes.map((l, i) => lues[i] ?? l).join("\n");
}

function lireClient(texte: string): string | null {
  const explicite = valeur(texte, "client(?:_nom)?|nom(?: et pr[ée]nom)? du client|nom du b[ée]n[ée]ficiaire|b[ée]n[ée]ficiaire|propri[ée]taire|demandeur|occupant|particulier");
  if (explicite) return nomPersonne(explicite) ?? nomPersonne(explicite.match(/\b(?:Mme|Monsieur|Madame|Mr|M\.)\s+[^\n;,|—–.]+/i)?.[0]);
  const nom = valeur(texte, "nom");
  const prenom = valeur(texte, "pr[ée]nom");
  const generique = nomPersonne([nom, prenom].filter(Boolean).join(" "));
  if (generique) return generique;
  return nomPersonne(texte.match(/\b(?:Mme|Monsieur|Madame|Mr|M\.)\s+[^\n;,|—–.]+/i)?.[0]);
}

function analyse(texteBrut: string, maintenant: Date): RdvExtrait & { technicien: string | null; remarques: string | null } {
  const { technicien, reste: texte } = separerTechnicien(texteBrut);
  // Les fiches ENSIO impriment le numéro du sous-traitant (IRVE) : on prend le premier numéro qui n'est pas le nôtre.
  const telephone = premierTelephoneClient(texte);
  const cp = texte.match(/\b\d{5}\s+[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ '\-]*/)?.[0]?.trim() ?? null;
  const adresse = valeur(texte, "adresse(?: du chantier| d'intervention)?")?.replace(/,?\s*\d{5}\s.*$/, "").trim() || texte.match(/\b\d{1,4}\s*(?:bis\s+|ter\s+)?(?:rue|avenue|av\.|boulevard|bd|route|chemin|impasse|allée|allee|place|lieu-dit)\s+[^\n;,|—–]+/i)?.[0]?.replace(/\s*\d{5}\s.*$/, "").trim() || "";
  const n = norm(texteBrut);
  const type: RdvExtrait["type"] = /depannage|\bsav\b/.test(n) ? "sav" : /maintenance/.test(n) ? "maintenance" : /visite/.test(n) && !/visite technique (?:faite|realisee|effectuee)/.test(n) ? "visite" : /controle/.test(n) ? "controle" : "installation";
  // Rubrique de date explicite : elle prime sur le reste du document ; sans heure, le rendez-vous est placé à 8 h, à confirmer.
  const ligneDate = valeur(texte, "date d'intervention|date(?: du)? (?:rdv|rendez-vous)|date|intervention");
  const dateSeule = ligneDate && RE_DATE.test(norm(ligneDate)) ? ligneDate : null;
  const dateHeure = dateSeule ? dateLocaleImport(`${dateSeule} ${valeur(texte, "heure|horaire|cr[ée]neau") ?? ""}`, maintenant) : null;
  const debut = dateSeule ? dateHeure ?? dateLocaleImport(`${dateSeule} 8h00`, maintenant) : dateLocaleImport(texte, maintenant);
  const heureAConfirmer = dateSeule && !dateHeure && debut ? "Heure à confirmer : non indiquée sur la fiche, rendez-vous placé à 8 h." : null;
  const plage = texte.match(/\b\d{1,2}[h:]\s*\d{0,2}\s*(?:et|à|a|-|–|\/|jusqu'à)\s*(\d{1,2})[h:]?\s*(\d{2})?\b/i);
  const fin = plage && Number(plage[1]) < 24 && Number(plage[2] ?? 0) < 60 ? `${pad(Number(plage[1]))}:${pad(Number(plage[2] ?? 0))}` : null;
  const remarques = remarquesUtiles(texte);
  return {
    client_nom: lireClient(texte) ?? "Client à préciser",
    reseau_client: valeur(texte, "réseau(?:_client)?|reseau(?:_client)?|enseigne|opérateur|operateur") ?? detecterReseauClient(texte),
    client_telephone: telephone,
    client_email: texte.replace(/\s*@\s*/g, "@").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null,
    adresse, cp_ville: valeur(texte, "cp.?ville|code postal(?: et ville)?") ?? cp,
    date_debut: debut, creneau_fin: fin, type,
    designation: valeur(texte, "désignation|designation|matériel|materiel|prestation"),
    numero_dossier: valeur(texte, "(?:n[°o]\\s*)?(?:dossier|ticket|commande|référence|reference)") ?? texteBrut.match(RE_REFERENCE)?.[0] ?? null,
    notes: [remarques, heureAConfirmer, technicien ? `Visite technique faite par : ${technicien}` : null].filter(Boolean).join("\n") || null,
    technicien, remarques,
  };
}

function intervention(texte: string, maintenant: Date): RdvExtrait {
  const { technicien: _t, remarques: _r, ...rdv } = analyse(texte, maintenant);
  return rdv;
}

const colonnes: Record<string, string> = {
  client: "client", nom: "client", "nom du client": "client", client_nom: "client", beneficiaire: "client",
  adresse: "adresse", "adresse du chantier": "adresse", cp_ville: "cpville", "cp / ville": "cpville", "cp ville": "cpville", "code postal": "cp", cp: "cp", ville: "ville",
  telephone: "telephone", tel: "telephone", client_telephone: "telephone", email: "email", client_email: "email",
  date: "date", "date debut": "date", date_debut: "date", "date rdv": "date", heure: "heure", "heure debut": "heure",
  reseau: "reseau", reseau_client: "reseau", enseigne: "reseau", "client reseau": "reseau",
  type: "type", designation: "designation", prestation: "designation", dossier: "dossier", numero_dossier: "dossier", ticket: "dossier", commande: "dossier", notes: "notes",
};

/** Recognises a column title even when worded differently ("Nom client", "Adresse installation", "Tél. portable"). */
export function colonneImport(cellule: string): string | undefined {
  const c = norm(cellule).replace(/[_\s]+/g, " ").replace(/[\s:*.]+$/, "").trim();
  if (!c) return undefined;
  const exact = colonnes[c];
  if (exact) return exact;
  // Une valeur de ligne (chiffres, longue phrase) n'est jamais un titre de colonne.
  if (c.length > 40 || /\d/.test(c) || c.split(" ").length > 5) return undefined;
  if (/technicien|intervenant|poseur|installateur|commercial|charge d'affaire|sous-traitant|equipe/.test(c)) return undefined;
  if (/prenom/.test(c)) return /\bnom\b/.test(c) ? "client" : "prenom";
  if (/mail|courriel/.test(c)) return "email";
  if (/\btel|telephone|portable|mobile|gsm/.test(c)) return "telephone";
  if (/postal|\bcp\b/.test(c)) return /ville|commune/.test(c) ? "cpville" : "cp";
  if (/ville|commune|localite/.test(c)) return "ville";
  if (/adresse|lieu d'intervention/.test(c)) return "adresse";
  if (/heure|horaire|creneau|^(?:debut|fin)$/.test(c)) return /fin/.test(c) ? "fin" : "heure";
  if (/\bdate|\bjour\b|\brdv\b|rendez/.test(c)) return "date";
  if (/reseau|enseigne|operateur/.test(c)) return "reseau";
  if (/client|beneficiaire|\bnom\b|particulier|destinataire/.test(c)) return "client";
  if (/dossier|ticket|commande|reference|\bref\b|affaire/.test(c)) return "dossier";
  if (/designation|prestation|materiel|\bborne\b|produit/.test(c)) return "designation";
  if (/remarque|commentaire|\bnotes?\b|observation/.test(c)) return "notes";
  return undefined;
}

const separateur = (l: string) => (l.includes("\t") ? "\t" : l.includes(";") ? ";" : "|");
const RE_VOIE = /\b\d{1,4}\s*(?:bis|ter)?,?\s+(?:rue|avenue|av\.?|boulevard|bd|route|rte|chemin|impasse|imp\.?|all[ée]e|place|lieu-dit|square|cours|quai|r[ée]sidence|lotissement|hameau|passage|venelle|cit[ée])\b/i;
const RE_CP = /\b\d{5}\s+[A-Za-zÀ-ÿ]/;
const RE_CIVILITE = /^\s*(?:M\.|Mme|Mlle|Mr|Monsieur|Madame)\s/i;
const RE_JOUR = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/i;
const RE_DATE = new RegExp(String.raw`\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b|\b\d{1,2}(?:er)?\s+(?:${mois.join("|")})\b`);

/** Name written before the street on a planning row ("09/12 8h30 DUPONT Jean 12 rue des Lilas…"). */
function nomAvantAdresse(bloc: string): string | null {
  const lignes = bloc.split("\n");
  const i = lignes.findIndex((l) => RE_VOIE.test(l));
  if (i < 0) return null;
  const ligne = lignes[i] ?? "";
  const avant = ligne.slice(0, ligne.search(RE_VOIE));
  const nettoyer = (v: string) => v
    .replace(/(?:\+33\s?|\b0)[1-9](?:[ .-]?\d{2}){4}\b/g, " ")
    .replace(/\b\d{1,2}[/.]\d{1,2}(?:[/.]\d{2,4})?\b/g, " ")
    .replace(/\b\d{1,2}\s*[hH:]\s*\d{0,2}\b/g, " ")
    .replace(new RegExp(String.raw`\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|matin|apr[èe]s-midi|${mois.join("|")}|janv|f[ée]vr?|avr|juil|sept|oct|nov|d[ée]c)\b\.?`, "gi"), " ")
    .replace(/\S*\d\S*/g, " ").replace(/[|—–\-:/]+/g, " ").replace(/\s+/g, " ").trim();
  return nomPersonne(nettoyer(avant)) ?? (i > 0 ? nomPersonne(nettoyer(lignes[i - 1] ?? "")) : null);
}

/** Splits free text (PDF, photo) into one block per address; day titles become the date of the rows below. */
export function decouperParAdresse(texte: string): { bloc: string; jour: string }[] {
  type Dossier = { lignes: string[]; lieu: boolean; voieSeule: boolean; jour: string };
  const dossiers: Dossier[] = [];
  let jour = "";
  let ouvert = false;
  const dernier = (): Dossier | undefined => (ouvert ? dossiers[dossiers.length - 1] : undefined);
  const ouvrir = (): Dossier => { const d: Dossier = { lignes: [], lieu: false, voieSeule: false, jour }; dossiers.push(d); ouvert = true; return d; };
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    const courant = dernier();
    if (!l) { if (courant?.lieu) ouvert = false; continue; }
    const voie = RE_VOIE.test(l), cp = RE_CP.test(l);
    if (voie || cp) {
      const d = courant && (!courant.lieu || (courant.voieSeule && cp && !voie)) ? courant : ouvrir();
      d.lignes.push(l); d.lieu = true; d.voieSeule = voie && !cp;
      continue;
    }
    // Titre de journée (« Mardi 9 décembre », « 10/12/2026 ») : date commune des lignes suivantes.
    if (l.length <= 40 && RE_DATE.test(norm(l)) && (RE_JOUR.test(norm(l)) || !/[a-z]{4,}/i.test(norm(l).replace(new RegExp(mois.join("|"), "g"), "")))) {
      jour = l; if (courant?.lieu) ouvert = false;
      continue;
    }
    const cible = !courant || (courant.lieu && (RE_CIVILITE.test(l) || /^\d{1,2}\s*[hH:]\s*\d{0,2}\b/.test(l))) ? ouvrir() : courant;
    cible.lignes.push(l);
  }
  return dossiers.filter((d) => d.lieu).map((d) => ({ bloc: d.lignes.join("\n"), jour: d.jour }));
}

/** Deterministic extraction only: retains source and leaves unknown fields empty for review. */
export function lireRdvSansIA(brut: string, maintenant = new Date()): RdvExtrait[] {
  const texte = rubriquesTableau(nettoyerTexteLu(brut));
  if (!texte.trim()) return [];
  const lignes = texte.trim().split(/\r?\n/);
  const titres = (l: string) => l.split(separateur(l)).map(colonneImport);
  const estEntete = (l: string) => {
    const cells = titres(l);
    const lieu = cells.some((c) => c === "adresse" || c === "ville" || c === "cp" || c === "cpville");
    return cells.includes("client") && (lieu || (cells.includes("date") && new Set(cells.filter(Boolean)).size >= 3));
  };
  const enteteIndex = lignes.findIndex(estEntete);
  if (enteteIndex >= 0) {
    const entete = lignes[enteteIndex];
    if (!entete) return [];
    let sep = separateur(entete);
    let headers = titres(entete);
    return lignes.slice(enteteIndex + 1).filter((l) => l.trim()).flatMap((l) => {
      // Chaque feuille Excel peut répéter ou réordonner ses colonnes.
      if (estEntete(l)) {
        sep = separateur(l);
        headers = titres(l);
        return [];
      }
      const values = l.split(sep);
      if (values.length < 2) return [];
      const row: Record<string, string> = {};
      // Deux colonnes de même nature (« Nom » et « Nom client ») : la première renseignée est gardée.
      headers.forEach((h, i) => { const v = values[i]?.trim() ?? ""; if (h && v && !row[h]) row[h] = v; });
      const client = [row.client, row.prenom].filter(Boolean).join(" ");
      if (!client && !row.adresse) return [];
      const source = Object.entries(row).map(([k, v]) => `${k}: ${v}`).join("\n");
      const r = intervention(source, maintenant);
      const date = dateLocaleImport(`${row.date ?? ""} ${row.heure ?? ""}`, maintenant);
      // Une date sans heure n'est pas transformée en rendez-vous, mais elle reste visible pour la relecture.
      const sansHeure = !date && row.date ? `Date indiquée sans heure : ${row.date}` : null;
      return [{ ...r, client_nom: client || "Client à préciser", adresse: row.adresse || "", cp_ville: row.cpville || [row.cp, row.ville].filter(Boolean).join(" ") || null,
        date_debut: date, creneau_fin: row.fin ? heureImport(row.fin) : r.creneau_fin, reseau_client: row.reseau || r.reseau_client,
        numero_dossier: row.dossier || null, designation: row.designation || null, notes: [row.notes?.trim() || r.notes, sansHeure].filter(Boolean).join("\n") || null }];
    });
  }
  const parClient = texte.trim().split(/\n(?=\s*(?:client(?:_nom)?|nom du client|bénéficiaire)\s*[:=])/i);
  if (parClient.length > 1) {
    const premier = parClient[0] ?? "";
    const preambule = !/^(?:client(?:_nom)?|nom du client|bénéficiaire)\s*[:=]/i.test(premier) && !/\b(?:adresse|rue|avenue|route|chemin)\b/i.test(premier);
    const commun = preambule ? premier : "";
    const dossiers = preambule ? parClient.slice(1) : parClient;
    // Les titres du planning ne sont pas des dossiers ; sa date commune reste utilisable.
    return dossiers.map((b) => {
      const rdv = intervention(b, maintenant);
      // Une seule fiche : la référence imprimée dans son titre (« NOM — QOP021041 ») lui appartient.
      const reference = dossiers.length === 1 ? commun.match(RE_REFERENCE)?.[0] ?? null : null;
      return { ...rdv, numero_dossier: rdv.numero_dossier ?? reference, date_debut: rdv.date_debut ?? dateLocaleImport(`${commun}\n${b}`, maintenant) };
    });
  }
  // Planning en texte libre (PDF, photo) : une intervention par adresse. Les fiches à rubriques « Libellé : valeur » restent un seul dossier.
  const rubriques = lignes.filter((l) => /^\s*[A-Za-zÀ-ÿ'’ ]{3,30}\s*[:=]\s*\S/.test(l)).length;
  const parAdresse = rubriques >= 3 ? [] : decouperParAdresse(texte);
  if (parAdresse.length > 1) {
    return parAdresse.map(({ bloc, jour }) => {
      const rdv = intervention(bloc, maintenant);
      const nom = rdv.client_nom === "Client à préciser" ? nomAvantAdresse(bloc) : null;
      return { ...rdv, client_nom: nom ?? rdv.client_nom, date_debut: (jour ? dateLocaleImport(`${jour}\n${bloc.replace(RE_DATE, " ")}`, maintenant) : null) ?? rdv.date_debut };
    });
  }
  const blocs = parClient.length > 1 ? parClient : texte.trim().split(/\n\s*\n+/);
  const independants = blocs.length > 1 && blocs.every((b) => /\b(?:rue|avenue|route|chemin|adresse)\b/i.test(b));
  if (independants) return blocs.map((b) => intervention(b, maintenant));
  const parLigne = lignes.filter((l) => l.trim());
  if (parLigne.length > 1 && parLigne.every((l) => /\b\d{1,4}\s+(?:rue|avenue|route|chemin|impasse)\b/i.test(l))) return parLigne.map((l) => intervention(l, maintenant));
  return [intervention(texte, maintenant)];
}

export function lireFicheSansIA(brut: string): FicheExtraite {
  const texte = rubriquesTableau(nettoyerTexteLu(brut));
  const r = analyse(texte, new Date());
  const puissance = texte.match(/\b\d{1,2}(?:[.,]\d)?\s*kW\b/i)?.[0] ?? null;
  const metrage = texte.match(/(?:métrage|metrage|longueur(?: de câble)?|câble|cable)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*m\b/i)?.[1];
  const phase = /triphas[eé]/i.test(texte) ? "Triphasé" : /monophas[eé]/i.test(texte) ? "Monophasé" : null;
  const pose = /pose\s*[:=]?\s*(?:sur pied|murale)/i.test(texte) ? (/sur pied/i.test(texte) ? "Sur pied" : "Murale") : null;
  const metrageM = metrage ? Number(metrage.replace(",", ".")) : null;
  // Résumé court : les valeurs lues et les remarques, la fiche complète reste jointe au chantier.
  const points = [puissance, phase, pose ? `Pose ${pose.toLowerCase()}` : null, metrageM ? `Câble prévu : ${metrageM} m` : null].filter(Boolean).join(" · ");
  const resume = [r.technicien ? `Visite technique faite par : ${r.technicien}` : null, points || null, r.remarques].filter(Boolean).join("\n").slice(0, 1000) || null;
  return { client_nom: r.client_nom === "Client à préciser" ? null : r.client_nom, technicien: r.technicien, adresse: r.adresse || null, cp_ville: r.cp_ville,
    puissance_borne: puissance, phase_installation: phase, type_pose: pose, metrage_m: metrageM, repartiteur: false, resume };
}
