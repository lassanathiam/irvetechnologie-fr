import { estDoublon, type ChantierComparable } from "./doublons-import";
import { repriseApresNouvelleDate } from "./reprogrammation-chantier";
import type { RdvExtrait } from "./import-rdv.functions";
import type { Database } from "@/integrations/supabase/types";

export type DossierImport = ChantierComparable & {
  id: string; notes?: string | null; partenaire?: string | null;
  statut?: string | null; date_debut: string; type?: string;
  termine_at?: string | null; probleme?: boolean | null; statut_facturation?: string | null; archive?: boolean | null;
};
const norm = (s: string | null | undefined) => (s ?? "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
export const typePlanningImport = (value?: string) => (["installation", "maintenance", "sav", "visite", "controle"] as const).find((t) => t === value);
export function referenceDossier(d: { numero_dossier?: string | null; notes?: string | null }) {
  return norm(d.numero_dossier || d.notes?.match(/(?:n[°o]?\s*)?(?:dossier|ticket|affaire)\s*[:#-]?\s*([^\n]+)/i)?.[1]);
}
export function dossierImportProtege(d: DossierImport) {
  return Boolean(d.termine_at || d.archive) || ["termine", "realise", "annule"].includes(d.statut ?? "") || ["facture", "paye"].includes(d.statut_facturation ?? "");
}
export function rapprochementPlanning(ligne: RdvExtrait, existants: DossierImport[], partenaire: string, nouveau = false, dossierChoisi?: string | null) {
  if (nouveau) return { dossier: null, ambigu: false, correspondances: [] as DossierImport[] };
  const ref = referenceDossier(ligne);
  const candidats = existants.filter((d) => norm(d.partenaire) === norm(partenaire) && !dossierImportProtege(d));
  const parRef = ref ? candidats.filter((d) => referenceDossier(d) === ref) : [];
  const matches = parRef.length ? parRef : candidats.filter((d) => {
    const autreRef = referenceDossier(d);
    return ref === autreRef && (!d.type || d.type === ligne.type) && estDoublon(ligne, d);
  });
  const choisi = dossierChoisi ? matches.find((d) => d.id === dossierChoisi) : null;
  return { dossier: choisi ?? (matches.length === 1 ? matches[0] ?? null : null), ambigu: matches.length > 1 && !choisi, correspondances: matches };
}

/** Seules les valeurs effectivement présentes sont modifiées ; preuves et facturation restent intactes. */
export function patchImportPlanning(avant: DossierImport, ligne: RdvExtrait) {
  if (dossierImportProtege(avant)) throw new Error("Ce chantier est clôturé : créez une nouvelle intervention pour conserver son historique.");
  const patch: Pick<Database["public"]["Tables"]["rendezvous"]["Update"],
    "client_nom" | "client_telephone" | "client_email" | "adresse" | "cp_ville" | "reseau_client" | "designation" | "creneau_fin" | "type" | "date_debut" | "date_a_confirmer" | "statut" | "probleme" | "demarre_at" | "termine_at" | "archive" | "notes" | "lat" | "lng" | "distance_km" | "duree_trajet_min"> = {};
  for (const cle of ["client_nom", "client_telephone", "client_email", "adresse", "cp_ville", "reseau_client", "designation", "creneau_fin"] as const) {
    const valeur = ligne[cle]?.trim();
    if (valeur && valeur !== "Client à préciser") patch[cle] = valeur;
  }
  if (ligne.type) patch["type"] = ligne.type;
  if (ligne.date_debut) {
    const date = new Date(ligne.date_debut);
    if (Number.isNaN(date.getTime())) throw new Error("Date de rendez-vous invalide.");
    patch["date_debut"] = date.toISOString();
    patch["date_a_confirmer"] = false;
    Object.assign(patch, repriseApresNouvelleDate(avant, date.toISOString()));
  }
  const notes = [...new Set([avant.notes, ligne.numero_dossier && !referenceDossier(avant) ? `N° dossier : ${ligne.numero_dossier}` : null, ligne.notes].filter((s): s is string => Boolean(s?.trim())))].join("\n");
  if (notes) patch["notes"] = notes.slice(0, 4000);
  return patch;
}