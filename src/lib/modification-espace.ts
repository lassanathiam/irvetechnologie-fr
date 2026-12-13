import { z } from "zod";
import { dateParisImport } from "./transmissions-partenaires";

/** Types d'intervention proposés dans les espaces partenaire et sous-traitant (mêmes clés que le Planning). */
export const TYPES_INTERVENTION = [
  { cle: "installation", label: "Installation" },
  { cle: "maintenance", label: "Maintenance" },
  { cle: "sav", label: "SAV / dépannage" },
  { cle: "visite", label: "Visite technique" },
  { cle: "controle", label: "Contrôle / conformité" },
] as const;

export const libelleTypeIntervention = (type?: string | null) =>
  TYPES_INTERVENTION.find((t) => t.cle === type)?.label ?? (type?.trim() || "Intervention");

type EtatChantier = {
  statut?: string | null;
  demarre_at?: string | null;
  termine_at?: string | null;
  statut_facturation?: string | null;
};

/**
 * Un partenaire ou un sous-traitant modifie son dossier tant que les travaux ne sont ni en cours,
 * ni terminés, ni annulés, ni facturés ; un dossier en pause ou à replanifier reste modifiable.
 */
export function chantierModifiable(c: EtatChantier): boolean {
  if (c.termine_at) return false;
  if (["termine", "realise", "annule", "en_cours"].includes(c.statut ?? "")) return false;
  if (["facture", "paye"].includes(c.statut_facturation ?? "")) return false;
  return true;
}

export const saisieModification = z.object({
  type: z.enum(["installation", "maintenance", "sav", "visite", "controle"]),
  adresse: z.string().trim().min(3, "Adresse trop courte.").max(300),
  cp_ville: z.string().trim().max(160),
  /** Vide = date à confirmer. */
  date: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  heure: z.union([z.literal(""), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)]),
  client_telephone: z.string().trim().max(40),
});
export type SaisieModification = z.infer<typeof saisieModification>;

/** Date et heure saisies à Paris ; sans heure, 08:00. Rien si la date est laissée vide. */
export function debutSaisi(date: string, heure: string): string | null {
  return date ? dateParisImport(`${date}T${heure || "08:00"}`) : null;
}

const jourHeure = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

type Avant = { type?: string | null; adresse?: string | null; cp_ville?: string | null; date_debut: string; date_a_confirmer?: boolean | null; client_telephone?: string | null };

/** Liste lisible de ce qui change réellement, pour prévenir le bureau ; vide = rien à enregistrer. */
export function changementsDossier(avant: Avant, saisie: SaisieModification): string[] {
  const out: string[] = [];
  const debut = debutSaisi(saisie.date, saisie.heure);
  if ((avant.type ?? "") !== saisie.type) out.push(`Type : ${libelleTypeIntervention(avant.type)} → ${libelleTypeIntervention(saisie.type)}`);
  const lieu = (a?: string | null, v?: string | null) => [a, v].map((x) => x?.trim()).filter(Boolean).join(", ");
  if (lieu(avant.adresse, avant.cp_ville) !== lieu(saisie.adresse, saisie.cp_ville)) out.push(`Adresse : ${lieu(avant.adresse, avant.cp_ville) || "—"} → ${lieu(saisie.adresse, saisie.cp_ville)}`);
  const dateAvant = avant.date_a_confirmer ? "à confirmer" : jourHeure(avant.date_debut);
  const dateApres = debut ? jourHeure(debut) : "à confirmer";
  if (dateAvant !== dateApres) out.push(`Rendez-vous : ${dateAvant} → ${dateApres}`);
  if ((avant.client_telephone ?? "").trim() !== saisie.client_telephone) out.push(`Téléphone client : ${avant.client_telephone?.trim() || "—"} → ${saisie.client_telephone || "—"}`);
  return out;
}
