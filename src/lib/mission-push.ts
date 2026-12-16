/** Événements de la cloche qui font sonner le téléphone du technicien : uniquement ce que le bureau décide pour lui. */
export const TYPES_SONNERIE_TECHNICIEN = ["affectation", "planning", "annule"] as const;
export const sonneTechnicien = (type: string): boolean => (TYPES_SONNERIE_TECHNICIEN as readonly string[]).includes(type);
/** Délai avant de reproposer la fenêtre d'activation après « Plus tard ». */
export const DELAI_REPROPOSER_MS = 3 * 86_400_000;
export const doitProposerPush = (reporteLe: number | null, maintenant: number): boolean =>
  reporteLe == null || maintenant - reporteLe >= DELAI_REPROPOSER_MS;
