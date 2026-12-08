import { expect, it } from 'bun:test';
import { verifierPhotosChantier, patchAnnulationValidation } from './validation-chantier';
function erreur(action: () => unknown) { try { action(); return ''; } catch (e) { return e instanceof Error ? e.message : String(e); } }
const rdv = { statut: 'termine', termine_at: '2026-12-08T08:00:00Z', chantier_valide: true, statut_facturation: 'a_facturer', paye_at: null };
it('refuse un dossier sans photo enregistrée', () => {
  expect(erreur(() => verifierPhotosChantier([]))).toContain('au moins une photo');
  expect(erreur(() => verifierPhotosChantier([{ path: '' }, { path: '  ' }, { path: null }]))).toContain('au moins une photo');
});
it('une photo de chantier suffit sans photo de PV', () => {
  expect(erreur(() => verifierPhotosChantier([{ path: 'chantier/terre.jpg' }]))).toBe('');
});
it('retire tous les repères de validation sans toucher aux preuves ni à la facturation', () => {
  expect(patchAnnulationValidation(rdv)).toEqual({ statut: 'en_cours', termine_at: null, retour_complete_at: null, chantier_valide: false, chantier_valide_at: null, chantier_valide_par: null });
});
it('protège les chantiers facturés ou payés', () => {
  for (const statut_facturation of ['facture', 'paye']) expect(erreur(() => patchAnnulationValidation({ ...rdv, statut_facturation }))).toContain('facturé');
  expect(erreur(() => patchAnnulationValidation({ ...rdv, paye_at: '2026-12-08' }))).toContain('payé');
});
it('refuse d’annuler une validation inexistante ou un chantier annulé', () => {
  expect(erreur(() => patchAnnulationValidation({ ...rdv, statut: 'confirme', termine_at: null, chantier_valide: false }))).toContain('pas validé');
  expect(erreur(() => patchAnnulationValidation({ ...rdv, statut: 'annule' }))).toContain('pas validé');
});
