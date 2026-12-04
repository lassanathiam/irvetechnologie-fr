import { describe, it, expect } from 'bun:test';
import { positionMissionVisible, positionMissionAncienne, missionAffectee, missionModifiable } from './mission-terrain';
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
