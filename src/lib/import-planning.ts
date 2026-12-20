import { adresseNorm, estDoublon, nomNorm, telNorm, type ChantierComparable } from "./doublons-import";
import type { RdvExtrait } from "./import-rdv.functions";
import type { Database } from "@/integrations/supabase/types";

export type DossierImport = ChantierComparable & {
  id: string; notes?: string | null; partenaire?: string | null;
  statut?: string | null; date_debut: string; type?: string;
  termine_at?: string | null; probleme?: boolean | null; statut_facturation?: string | null; archive?: boolean | null;
  passage_origine_id?: string | null; passage_charge?: string | null; cp_ville?: string | null;
};
const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
export const typePlanningImport = (value?: string) => (["installation", "maintenance", "sav", "visite", "controle"] as const).find((t) => t === value);
// Codes marché / prestation ENSIO (ex. 10S00550, 10S00560) partagés par de nombreux clients : jamais un n° de dossier unique.
const CODE_MARCHE_PARTAGE = /^10s\d{4,}$/i;
export function referenceDossier(d: { numero_dossier?: string | null; notes?: string | null }) {
  const ref = norm(d.numero_dossier || d.notes?.match(/(?:n[°o]?\s*)?(?:dossier|ticket|affaire)\s*[:#-]?\s*([^\n]+)/i)?.[1]);
  return CODE_MARCHE_PARTAGE.test(ref) ? "" : ref;
}
/** Vérifie que deux fiches partagent au moins un repère client (nom, adresse ou téléphone), pour ne jamais fusionner deux clients différents sur un même code. */
export function memeRepereClient(a: ChantierComparable, b: ChantierComparable): boolean {
  const na = nomNorm(a.client_nom), nb = nomNorm(b.client_nom);
  if (na && nb && na !== "client preciser" && nb !== "client preciser" && na === nb) return true;
  const aa = adresseNorm(a.adresse), ab = adresseNorm(b.adresse);
  if (aa.length >= 5 && aa === ab) return true;
  const ta = telNorm(a.client_telephone), tb = telNorm(b.client_telephone);
  return Boolean(ta && ta === tb);
}
const codePostal = (d: { adresse?: string | null; cp_ville?: string | null }) => `${d.cp_ville ?? ""} ${d.adresse ?? ""}`.match(/\b\d{5}\b/)?.[0] ?? "";
const voieSansComplement = (a: string | null | undefined) => adresseNorm(a).split(" ").filter((w) => !/^\d{5}$/.test(w) && !["bis", "ter", "quater"].includes(w)).join(" ");
/** Même numéro, même voie et même code postal (« 29 » et « 29 Bis » compris) : simple alerte, jamais un rapprochement automatique. */
export function memeAdressePostale(a: { adresse?: string | null; cp_ville?: string | null }, b: { adresse?: string | null; cp_ville?: string | null }): boolean {
  const va = voieSansComplement(a.adresse), vb = voieSansComplement(b.adresse);
  const ca = codePostal(a), cb = codePostal(b);
  return /^\d/.test(va) && va.length >= 5 && (va === vb || va.startsWith(`${vb} `) || vb.startsWith(`${va} `)) && Boolean(ca) && ca === cb;
}
export function dossierImportProtege(d: DossierImport) {
  return Boolean(d.termine_at || d.archive) || ["termine", "realise", "annule"].includes(d.statut ?? "") || ["facture", "paye"].includes(d.statut_facturation ?? "");
}
const termine = (d: DossierImport) => Boolean(d.termine_at) || ["termine", "realise"].includes(d.statut ?? "");
const jourParis = (t: number | string) => new Date(t).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
/** Chantier clôturé le jour même : une mise à jour de planning reçue ensuite est déjà dépassée, la ligne n'est pas reprise d'office. */
export function termineAujourdhui(d: DossierImport | null | undefined, maintenant = Date.now()) {
  return Boolean(d?.termine_at) && jourParis(d!.termine_at!) === jourParis(maintenant);
}

/**
 * Tous les chantiers existants du donneur d'ordre (sauf annulés) sont rapprochables, même terminés,
 * archivés ou facturés : l'import ne bloque jamais, il choisit le plus pertinent (modifiable ensuite).
 * `supplementaireConseille` : type différent → proposer une intervention supplémentaire à facturer.
 */
export function rapprochementPlanning(ligne: RdvExtrait, existants: DossierImport[], partenaire: string, nouveau = false, dossierChoisi?: string | null) {
  if (nouveau) return { dossier: null, ambigu: false, correspondances: [] as DossierImport[], supplementaireConseille: false, adresseIdentique: [] as DossierImport[] };
  const ref = referenceDossier(ligne);
  const candidats = existants.filter((d) => norm(d.partenaire) === norm(partenaire) && d.statut !== "annule");
  const parRef = ref ? candidats.filter((d) => referenceDossier(d) === ref && memeRepereClient(ligne, d)) : [];
  const matches = (parRef.length ? parRef : candidats.filter((d) => {
    const autreRef = referenceDossier(d);
    return (!ref || !autreRef) && estDoublon(ligne, d);
  })).sort((a, b) => Number(b.type === ligne.type) - Number(a.type === ligne.type)
    || Number(termine(a)) - Number(termine(b))
    || new Date(b.date_debut).getTime() - new Date(a.date_debut).getTime()
    || a.id.localeCompare(b.id));
  // Aucun rapprochement sûr : les chantiers du même donneur d'ordre à la même adresse sont seulement signalés, l'équipe choisit.
  const adresseIdentique = matches.length ? [] : candidats.filter((d) => memeAdressePostale(ligne, d));
  const parAdresse = dossierChoisi ? adresseIdentique.find((d) => d.id === dossierChoisi) ?? null : null;
  const dossier = parAdresse ?? (dossierChoisi ? matches.find((d) => d.id === dossierChoisi) : null) ?? matches[0] ?? null;
  return { dossier, ambigu: false, correspondances: parAdresse ? adresseIdentique : matches, adresseIdentique: parAdresse ? [] : adresseIdentique, supplementaireConseille: Boolean(dossier?.type && dossier.type !== ligne.type) };
}

/**
 * Chantier existant : seules les dates changent (et les champs vides sont complétés).
 * Une nouvelle date à partir d'aujourd'hui rouvre le chantier ; facturation, photos, PV et signatures restent intacts.
 */
export function patchImportPlanning(avant: DossierImport & Record<string, unknown>, ligne: RdvExtrait, maintenant = Date.now()) {
  const patch: Pick<Database["public"]["Tables"]["rendezvous"]["Update"],
    "client_telephone" | "client_email" | "adresse" | "cp_ville" | "reseau_client" | "designation" | "creneau_fin" | "date_debut" | "date_a_confirmer" | "statut" | "probleme" | "demarre_at" | "termine_at" | "archive" | "notes"> = {};
  for (const cle of ["client_telephone", "client_email", "adresse", "cp_ville", "reseau_client", "designation"] as const) {
    const valeur = ligne[cle]?.trim();
    const actuel = avant[cle];
    if (valeur && !(typeof actuel === "string" && actuel.trim())) patch[cle] = valeur;
  }
  if (ligne.creneau_fin?.trim()) patch["creneau_fin"] = ligne.creneau_fin.trim();
  if (ligne.date_debut) {
    const date = new Date(ligne.date_debut);
    if (Number.isNaN(date.getTime())) throw new Error("Date de rendez-vous invalide.");
    patch["date_debut"] = date.toISOString();
    patch["date_a_confirmer"] = false;
    const debutJour = new Date(maintenant); debutJour.setHours(0, 0, 0, 0);
    const change = new Date(avant.date_debut).getTime() !== date.getTime();
    if (change && date.getTime() >= debutJour.getTime() && avant.statut !== "annule") {
      if (termine(avant) || avant.archive) Object.assign(patch, { statut: "planifie", probleme: false, demarre_at: null, termine_at: null, archive: false });
      else if (avant.statut === "en_pause" || avant.probleme) Object.assign(patch, { statut: "planifie", probleme: false, demarre_at: null });
    }
  }
  const notes = [...new Set([avant.notes, ligne.numero_dossier && !referenceDossier(avant) ? `N° dossier : ${ligne.numero_dossier}` : null, ligne.notes].filter((s): s is string => Boolean(s?.trim())))].join("\n");
  if (notes && notes !== avant.notes) patch["notes"] = notes.slice(0, 4000);
  return patch;
}
