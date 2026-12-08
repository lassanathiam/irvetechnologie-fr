/** Une photo de n'importe quelle catégorie suffit ; le PV reste facultatif. */
export function verifierPhotosChantier(photos: readonly { path: string | null }[]) {
  if (!photos.some(photo => Boolean(photo.path?.trim()))) {
    throw new Error('Ajoutez au moins une photo enregistrée avant de valider ou clôturer le chantier.');
  }
}
export function patchAnnulationValidation(rdv: { statut: string; termine_at: string | null; chantier_valide: boolean | null; statut_facturation: string; paye_at: string | null }) {
  if (['facture', 'paye'].includes(rdv.statut_facturation) || rdv.paye_at) {
    throw new Error('Ce chantier est déjà facturé ou payé : sa validation ne peut pas être annulée.');
  }
  if (rdv.statut === 'annule' || !(rdv.termine_at || rdv.chantier_valide || ['termine', 'realise'].includes(rdv.statut))) {
    throw new Error('Ce chantier n’est pas validé.');
  }
  return { statut: 'en_cours', termine_at: null, retour_complete_at: null, chantier_valide: false, chantier_valide_at: null, chantier_valide_par: null };
}
