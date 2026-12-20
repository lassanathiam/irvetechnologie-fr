import { expect, it } from 'bun:test';
import { patchReplanificationMission } from './replanification-mission';
import { missionDuJour, ongletMission } from './mission-terrain';
import { repriseApresNouvelleDate } from './reprogrammation-chantier';

it('un dossier à replanifier reste ouvert, conserve ses preuves, dates, temps et facturation', () => {
  const avant = { date_debut: '2026-12-08T09:00:00Z', demarre_at: '2026-12-08T09:05:00Z', termine_at: null, statut_facturation: 'non_facture', temps_travail_secondes: 600, photos: ['preuve'], signature: 'signée' };
  const patch = patchReplanificationMission('  Client absent  ', '2026-12-08T09:15:00Z');
  expect(patch).toEqual({ statut: 'non_realise', probleme: true, probleme_note: 'Dossier à replanifier — Client absent', echec_motif: 'Client absent', echec_at: '2026-12-08T09:15:00Z' });
  const apres = { ...avant, ...patch };
  for (const cle of Object.keys(avant) as (keyof typeof avant)[]) expect(apres[cle]).toEqual(avant[cle]);
});
it('ne crée jamais un motif à la place du technicien', () => {
  let refuse = false;
  try { patchReplanificationMission('   ', '2026-12-08T09:15:00Z'); } catch { refuse = true; }
  expect(refuse).toBe(true);
});
it('range le dossier dans À replanifier et propose le rendez-vous suivant', () => {
  const bloque = { id: 'bloque', date_debut: '2026-12-08T09:00:00Z', statut: 'non_realise', termine_at: null };
  const suivant = { ...bloque, id: 'suivant', date_debut: '2026-12-08T11:00:00Z', statut: 'confirme' };
  expect(ongletMission(bloque)).toBe('a_replanifier');
  expect(missionDuJour([bloque, suivant], Date.parse('2026-12-08T08:00:00Z'))?.id).toBe('suivant');
});
it('revient dans À faire à la nouvelle date, sans changer la facturation', () => {
  const avant = { date_debut: '2026-12-08T09:00:00Z', statut: 'non_realise', termine_at: null, probleme: true, statut_facturation: 'non_facture' };
  const patch = repriseApresNouvelleDate(avant, '2026-12-09T09:00:00Z');
  expect(patch).toEqual({ statut: 'planifie', probleme: false, demarre_at: null });
  expect(ongletMission({ ...avant, ...patch }, Date.parse('2026-12-08T12:00:00Z'))).toBe('a_faire');
  expect(Object.keys(patch).includes('statut_facturation')).toBe(false);
});
