import { expect, it } from 'bun:test';
import { emailActionChantier, emailDemarrageChantier, peutAnnulerDemarrage } from './demarrage-chantier';
const r = { statut: 'en_cours', demarre_at: '2026-12-05T09:00:00Z', termine_at: null, temps_travail_secondes: 0, probleme: false };
it('autorise l’annulation du premier démarrage accidentel', () => expect(peutAnnulerDemarrage(r)).toBe(true));
it('protège les heures accumulées avant une reprise', () => expect(peutAnnulerDemarrage({ ...r, temps_travail_secondes: 3600 })).toBe(false));
it('ne peut pas annuler une pause réelle', () => expect(peutAnnulerDemarrage({ ...r, statut: 'en_pause' })).toBe(false));
it('ne peut pas annuler un chantier terminé', () => expect(peutAnnulerDemarrage({ ...r, termine_at: '2026-12-05T10:00:00Z' })).toBe(false));
it('ne peut pas masquer un problème', () => expect(peutAnnulerDemarrage({ ...r, probleme: true })).toBe(false));
it('démarrage, reprise et annulation sont sans email', () => {
  for (const type of ['demarrage', 'reprise', 'annulation', 'planning', 'photos', 'affectation', 'finances']) expect(emailActionChantier(type, '')).toBe(false);
  expect(emailActionChantier('avancement', 'Client — Travaux en cours.')).toBe(false);
  expect(emailActionChantier('avancement', 'Client — État : confirme')).toBe(false);
});
for (const type of ['chantier_pause', 'probleme', 'chantier_non_realise']) {
  it(`conserve l’email pour ${type}`, () => expect(emailActionChantier(type, '')).toBe(true));
}
it('n’envoie aucun email général en doublon du retour de travaux', () => {
  expect(emailActionChantier('chantier_termine', '')).toBe(false);
  expect(emailActionChantier('avancement', 'Client — Travaux terminés.')).toBe(false);
});
it('envoie l’email de démarrage seulement au donneur d’ordre qui l’a demandé', () => {
  expect(emailDemarrageChantier('chantier_demarre', true)).toBe(true);
  expect(emailDemarrageChantier('chantier_demarre', false)).toBe(false);
  expect(emailDemarrageChantier('chantier_demarre', null)).toBe(false);
  expect(emailDemarrageChantier('avancement', true)).toBe(false);
  expect(emailActionChantier('chantier_demarre', '')).toBe(false);
});
