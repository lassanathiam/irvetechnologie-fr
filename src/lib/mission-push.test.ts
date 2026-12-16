import { expect, it } from 'bun:test';
import { doitProposerPush, sonneTechnicien, DELAI_REPROPOSER_MS } from './mission-push';

it('le téléphone du technicien sonne pour une affectation, une nouvelle date ou une annulation', () => {
  expect(['affectation', 'planning', 'annule'].every(sonneTechnicien)).toBe(true);
});
it('ses propres actions (arrivée, pause, fin) ne le font pas sonner', () => {
  expect(['demarrage', 'pause', 'termine', 'correction', 'probleme', 'etat'].some(sonneTechnicien)).toBe(false);
});
it('la fenêtre d’activation est proposée la première fois, puis seulement après le délai suivant « Plus tard »', () => {
  expect(doitProposerPush(null, 1000)).toBe(true);
  expect(doitProposerPush(1000, 1000 + DELAI_REPROPOSER_MS - 1)).toBe(false);
  expect(doitProposerPush(1000, 1000 + DELAI_REPROPOSER_MS)).toBe(true);
});
