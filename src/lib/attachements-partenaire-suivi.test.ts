import { expect, it } from 'bun:test';
import { colonneAttachementPartenaire } from './attachements-partenaire-suivi';
const envoye = { statut: 'envoye', validation_requise: true };
it('place un attachement envoyé en attente de validation', () => {
  expect(colonneAttachementPartenaire(envoye)).toBe('validation');
});
it('fait avancer la validation vers la préparation de facture', () => {
  expect(colonneAttachementPartenaire({ ...envoye, statut: 'accepte', accepted_at: '2026-12-05' })).toBe('facturation');
});
it('conserve une validation enregistrée même si le statut ne la répète pas', () => {
  expect(colonneAttachementPartenaire({ ...envoye, accepted_at: '2026-12-05' })).toBe('facturation');
});
it('ne réclame pas de validation quand elle est facultative', () => {
  expect(colonneAttachementPartenaire({ ...envoye, validation_requise: false })).toBe('facturation');
});
it('place une vraie facture créée dans les factures à déposer', () => {
  expect(colonneAttachementPartenaire({ ...envoye, facture: { statut: 'validee' } })).toBe('depot');
});
it('fait avancer un dépôt enregistré vers attente de paiement', () => {
  expect(colonneAttachementPartenaire({ ...envoye, facture: { statut: 'validee', depose_at: '2026-12-05' } })).toBe('paiement');
});
it('clôture seulement sur un paiement enregistré, même sans dépôt préalable', () => {
  expect(colonneAttachementPartenaire({ ...envoye, facture: { statut: 'payee' } })).toBe('cloture');
  expect(colonneAttachementPartenaire({ ...envoye, facture: { statut: 'validee', paid_at: '2026-12-05' } })).toBe('cloture');
});
it('sépare les demandes de correction et refus avant validation', () => {
  expect(colonneAttachementPartenaire({ ...envoye, demande_correction: 'Corriger le métrage' })).toBe('correction');
  expect(colonneAttachementPartenaire({ ...envoye, statut: 'refuse' })).toBe('correction');
});
it('ne ramène pas un attachement validé en correction à cause d’une ancienne demande', () => {
  expect(colonneAttachementPartenaire({ ...envoye, statut: 'accepte', demande_correction: 'Ancienne demande' })).toBe('facturation');
});
it('une facture annulée ou brouillon ne fait pas avancer le dossier', () => {
  expect(colonneAttachementPartenaire({ ...envoye, statut: 'accepte', facture: { statut: 'annulee', depose_at: '2026-12-05' } })).toBe('facturation');
  expect(colonneAttachementPartenaire({ ...envoye, facture: { statut: 'brouillon' } })).toBe('validation');
});
it('les faits de la facture priment sur un ancien suivi attachement', () => {
  expect(colonneAttachementPartenaire({ ...envoye, paye_at: '2026-12-05', facture: { statut: 'validee' } })).toBe('depot');
});
it('préserve le suivi historique quand aucune facture n’est liée', () => {
  expect(colonneAttachementPartenaire({ ...envoye, paye_at: '2026-12-05' })).toBe('cloture');
  expect(colonneAttachementPartenaire({ ...envoye, depose_at: '2026-12-05' })).toBe('paiement');
  expect(colonneAttachementPartenaire({ ...envoye, statut: 'facture' })).toBe('depot');
});