/** Métrage de câble inclus dans le forfait selon le donneur d'ordre (bordereau ENSIO : 15 m). */
export function metrageInclusDefaut(partenaire?: string | null): number {
  void partenaire;
  return 15; // forfait câble de 15 m pour tous les donneurs d’ordre
}
