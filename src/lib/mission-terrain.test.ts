import { describe, it, expect } from 'bun:test';
import { positionMissionVisible, positionMissionAncienne, missionAffectee, missionModifiable, classerMissionsTerrain, missionsCartographiables, joursMissionTerrain } from './mission-terrain';
import { identiteAffectationMission } from './mission-terrain';
const maintenant = new Date('2026-12-04T10:10:00Z').getTime();
it('affectation et retrait synchronisent identité et nom sans toucher à la facturation', () => {
  expect(identiteAffectationMission({id:'rayen',nom:'Rayen'})).toEqual({mission_technicien_id:'rayen',technicien:'Rayen'});
  expect(identiteAffectationMission(null)).toEqual({mission_technicien_id:null,technicien:null});
});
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

describe('Carte complète du technicien', () => {
  it('conserve les 12 ou 15 affectations localisées indépendamment des dates et états de la liste', () => {
    for (const total of [12, 15]) {
      const missions = Array.from({length: total}, (_, i) => ({id: String(i), lat: 47.2, lng: -1.5, date_debut: i === 0 ? '2026-12-04T09:00:00Z' : '2026-12-08T09:00:00Z', statut: i === 1 ? 'en_pause' : 'planifie', termine_at: null}));
      expect(classerMissionsTerrain(missions, maintenant).proches.length).toBe(1);
      expect(missionsCartographiables(missions).length).toBe(total);
    }
  });
  it('écarte seulement les coordonnées absentes ou invalides', () => {
    expect(missionsCartographiables([{lat: null, lng: -1}, {lat: 47, lng: null}, {lat: 'invalide', lng: -1}, {lat: '47.2', lng: '-1.5'}])).toEqual([{lat: '47.2', lng: '-1.5'}]);
  });
});

describe('Week-ends terrain', () => {
  it('saute samedi et dimanche sans chantier pour afficher lundi et mardi', () => {
    expect(joursMissionTerrain([], new Date('2026-12-05T09:00:00Z').getTime())).toEqual(['2026-12-07', '2026-12-08']);
    expect(joursMissionTerrain([], new Date('2026-12-06T09:00:00Z').getTime())).toEqual(['2026-12-07', '2026-12-08']);
  });
  it('garde samedi ou dimanche lorsqu’une intervention y est prévue', () => {
    const mission = (date_debut: string) => ({date_debut, statut: 'planifie', termine_at: null});
    const samedi = new Date('2026-12-05T09:00:00Z').getTime();
    expect(joursMissionTerrain([mission('2026-12-05T10:00:00Z')], samedi)).toEqual(['2026-12-05', '2026-12-07']);
    expect(joursMissionTerrain([mission('2026-12-06T10:00:00Z')], samedi)).toEqual(['2026-12-06', '2026-12-07']);
    expect(joursMissionTerrain([mission('2026-12-05T10:00:00Z'),mission('2026-12-06T10:00:00Z')], samedi)).toEqual(['2026-12-05', '2026-12-06']);
  });
  it('ne compte pas un chantier déjà terminé comme un week-end travaillé', () => {
    expect(joursMissionTerrain([{date_debut:'2026-12-05T10:00:00Z',statut:'termine',termine_at:null}],new Date('2026-12-05T09:00:00Z').getTime())).toEqual(['2026-12-07','2026-12-08']);
  });
});
