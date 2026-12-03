/** Le PV reste toujours proposé dans Retour travaux, mais n'est jamais bloquant pour valider un chantier. */
export function photoPvObligatoire(_partenaire?: string | null, _reseauClient?: string | null): boolean {
  return false;
}

export function verifierPhotoPv(
  _partenaire: string | null | undefined,
  _reseauClient: string | null | undefined,
  _photos: readonly { categorie: string }[],
  _pvSigneDansApp = false,
): void {
  // Le PV est facultatif (notamment en maintenance) : ne jamais bloquer la clôture d'un dossier.
}