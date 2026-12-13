/**
 * État d'un chantier tel qu'il est proposé dans la liste du Planning (navigateur et serveur).
 * Il reflète les onglets du Planning : sans date = à planifier, rendez-vous dépassé non fait = à replanifier,
 * et un seul état de fin, « Terminé ». Lecture seule : cette règle classe, elle n'écrit rien.
 */
import { rendezVousPasseNonFait } from "./echec-chantier";

export const ETATS_CHANTIER = [
  { v: "a_planifier", l: "À planifier" },
  { v: "planifie", l: "Planifié" },
  { v: "confirme", l: "Confirmé" },
  { v: "a_replanifier", l: "À replanifier" },
  { v: "en_cours", l: "Travaux en cours" },
  { v: "en_pause", l: "Partiellement réalisé" },
  { v: "termine", l: "Terminé" },
  { v: "annule", l: "Annulé" },
] as const;
export type EtatChantierListe = (typeof ETATS_CHANTIER)[number]["v"];

type Chantier = Parameters<typeof rendezVousPasseNonFait>[0];

/** État affiché : il se place tout seul selon la date et l'avancement, sans saisie. */
export function etatChantier(r: Chantier, maintenant: number = Date.now()): EtatChantierListe {
  const s = r.statut ?? "planifie";
  if (s === "annule") return "annule";
  if (r.termine_at || s === "termine" || s === "realise") return "termine";
  if (s === "en_cours" || s === "en_pause") return s;
  if (r.date_a_confirmer) return "a_planifier";
  if (s === "non_realise" || rendezVousPasseNonFait(r, maintenant)) return "a_replanifier";
  return s === "confirme" ? "confirme" : "planifie";
}

/**
 * Ce qu'il faut faire quand l'équipe choisit un état dans la liste :
 * un statut à enregistrer, une remise « à planifier » (sans date), ou une date à fixer d'abord.
 */
export function choixEtat(r: Chantier, choisi: EtatChantierListe, maintenant: number = Date.now()):
  | { action: "aucune" }
  | { action: "statut"; statut: "planifie" | "confirme" | "non_realise" | "en_cours" | "en_pause" | "termine" | "annule" }
  | { action: "a_planifier" }
  | { action: "date_requise" } {
  const actuel = etatChantier(r, maintenant);
  if (choisi === actuel) return { action: "aucune" };
  if (choisi === "a_planifier") return { action: "a_planifier" };
  if (choisi === "a_replanifier") return { action: "statut", statut: "non_realise" };
  // Planifié ou confirmé demande une vraie date à venir : sans elle le chantier reste à planifier ou à replanifier.
  if ((choisi === "planifie" || choisi === "confirme") && (actuel === "a_planifier" || actuel === "a_replanifier")) return { action: "date_requise" };
  return { action: "statut", statut: choisi };
}

/**
 * Chantier « à planifier » : sa date n'est pas fixée et les travaux n'ont pas commencé.
 * Il n'a pas de jour d'intervention : il sort des listes datées (jour, à venir, rappels, portail du technicien).
 */
export function sansDateFixee(r: { date_a_confirmer?: boolean | null; demarre_at?: string | null; termine_at?: string | null }): boolean {
  return Boolean(r.date_a_confirmer) && !r.demarre_at && !r.termine_at;
}
