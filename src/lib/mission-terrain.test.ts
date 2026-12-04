import { describe, it, expect } from 'bun:test';
import { positionMissionVisible, positionMissionAncienne, missionAffectee, missionModifiable, classerMissionsTerrain } from './mission-terrain';
const maintenant = new Date('2026-12-04T10:10:00Z').getTime();
describe('Confidentialité Mission chantier', () => {
  it('ne montre que les positions de la même tournée', () => {
    expect(positionMissionVisible(false, true, '2026-12-04T10:09:00Z', maintenant)).toBe(false);
    expect(positionMissionVisible(true, true, '2026-12-04T10:09:00Z', maintenant)).toBe(true);
  });
  it('coupe les positions révoquées et expirées après dix minutes', () => {
    expect(positionMissionVisible(true, false, '2026-12-04T10:09:00Z', maintenant)).toBe(false);
    expect(positionMissionVisible(true, true, '2026-12-04T09:59:59Z', maintenant)).toBe(false);
  });
  it('signale une position de plus de deux minutes comme ancienne', () => {
    expect(positionMissionAncienne('2026-12-04T10:07:59Z', maintenant)).toBe(true);
    expect(positionMissionAncienne('2026-12-04T10:09:00Z', maintenant)).toBe(false);
  });
  it('ne donne pas accès au chantier affecté à un autre technicien ou archivé', () => {
    expect(missionAffectee('altaj', 'lassana', false)).toBe(false);
    expect(missionAffectee('lassana', 'lassana', false)).toBe(true);
    expect(missionAffectee('lassana', 'lassana', true)).toBe(false);
  });
  it('ne rouvre pas un chantier terminé depuis le portail', () => {
    expect(missionModifiable('termine', null)).toBe(false);
    expect(missionModifiable('planifie', '2026-12-04T09:00:00Z')).toBe(false);
    expect(missionModifiable('en_pause', null)).toBe(true);
  });
});

describe('Priorité terrain aujourd’hui et demain', () => {
  const mission = (id: string, date_debut: string, statut = 'planifie', probleme = false) => ({ id, date_debut, statut, probleme, termine_at: null });
  it('affiche uniquement le jour et le lendemain, sans perdre les autres dossiers', () => {
    const groupes = classerMissionsTerrain([
      mission('hier', '2026-12-03T09:00:00Z'), mission('jour', '2026-12-04T09:00:00Z'),
      mission('demain', '2026-12-05T09:00:00Z'), mission('plus-tard', '2026-12-06T09:00:00Z'),
      mission('pause', '2026-12-02T09:00:00Z', 'en_pause'), mission('fini', '2026-12-04T09:00:00Z', 'termine'),
    ], maintenant);
    expect(groupes.proches.map(m => m.id)).toEqual(['jour', 'demain']);
    expect(groupes.a_venir.map(m => m.id)).toEqual(['plus-tard']);
    expect(groupes.retard.map(m => m.id)).toEqual(['hier']);
    expect(groupes.pause_probleme.map(m => m.id)).toEqual(['pause']);
    expect(groupes.termines.map(m => m.id)).toEqual(['fini']);
  });
  it('fait revenir un chantier partiellement réalisé reprogrammé aujourd’hui', () => {
    expect(classerMissionsTerrain([mission('reprendre', '2026-12-04T09:00:00Z', 'en_pause', true)], maintenant).proches.map(m => m.id)).toEqual(['reprendre']);
  });
  it('utilise les jours français même après minuit et au changement de mois', () => {
    const groupes = classerMissionsTerrain([mission('jour', '2026-12-31T23:15:00Z'), mission('demain', '2027-01-02T10:00:00Z'), mission('ancien', '2026-12-31T09:00:00Z')], new Date('2026-12-31T23:05:00Z').getTime());
    expect(groupes.proches.map(m => m.id)).toEqual(['jour', 'demain']);
    expect(groupes.retard.map(m => m.id)).toEqual(['ancien']);
  });
});
