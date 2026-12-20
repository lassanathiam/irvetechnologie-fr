import { describe, it, expect } from 'bun:test';
import { positionMissionVisible, positionMissionAncienne, missionAffectee, missionModifiable, classerMissionsTerrain, missionsCartographiables, joursMissionTerrain, lundiMissionTerrain, semaineMissionTerrain, rechercherMission, ongletMission, compterOngletsMission, prochaineMission, missionDuJour } from './mission-terrain';
import { identiteAffectationMission, memeTechnicien, technicienPortailPourNom } from './mission-terrain';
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

describe('Semaine terrain complète', () => {
  const mission = (id: string, date_debut: string, statut = 'confirme') => ({id,date_debut,statut,termine_at:null});
  it('le dimanche montre lundi à vendredi de la semaine suivante, même les jours vides', () => {
    const ref=Date.parse('2026-12-06T16:15:00Z');
    expect(lundiMissionTerrain(ref)).toBe('2026-12-07');
    expect(joursMissionTerrain([],ref)).toEqual(['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11']);
  });
  it('la semaine conserve les chantiers terminés et exclut seulement les annulations', () => {
    const jours=semaineMissionTerrain([mission('lundi','2026-12-07T09:00:00Z'),mission('fini','2026-12-09T09:00:00Z','termine'),mission('annule','2026-12-10T09:00:00Z','annule'),mission('vendredi','2026-12-11T10:00:00Z')],'2026-12-07');
    expect(jours.flatMap(j=>j.items.map(m=>m.id))).toEqual(['lundi','fini','vendredi']);
    expect(jours.length).toBe(5);
  });
  it('les cinq jours sont prioritaires sans masquer les anciens problèmes', () => {
    const groupes=classerMissionsTerrain([mission('mercredi','2026-12-09T09:00:00Z'),mission('pause','2026-12-03T09:00:00Z','en_pause'),mission('suivant','2026-12-14T09:00:00Z')],Date.parse('2026-12-06T16:15:00Z'));
    expect(groupes.proches.map(m=>m.id)).toEqual(['mercredi']);
    expect(groupes.pause_probleme.map(m=>m.id)).toEqual(['pause']);
    expect(groupes.a_venir.map(m=>m.id)).toEqual(['suivant']);
  });
  it('les dates et jours utilisent Paris, même autour de minuit et du nouvel an', () => {
    expect(lundiMissionTerrain(Date.parse('2026-12-06T23:15:00Z'))).toBe('2026-12-07');
    expect(joursMissionTerrain([],Date.parse('2026-12-31T23:05:00Z'))).toEqual(['2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01']);
  });
  it('la recherche couvre nom, adresse, ville et opérateur, sans dépendre de la semaine', () => {
    const missions=[{client_nom:'Élodie Bourguet',adresse:'Rue du Stade',cp_ville:'44522 Mésanger',reseau_client:'50FIVE'}, {client_nom:'Dupont',adresse:'Avenue de Rennes',cp_ville:'44000 Nantes',reseau_client:'DKV'}];
    expect(rechercherMission(missions,'elodie mesanger')).toEqual([missions[0]!]);
    expect(rechercherMission(missions,'50five')).toEqual([missions[0]!]);
    expect(rechercherMission(missions,'nantes')).toEqual([missions[1]!]);
    expect(rechercherMission(missions,'introuvable')).toEqual([]);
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
  it('ajoute les jours du week-end seulement lorsqu’un chantier y est prévu', () => {
    const missions=[{date_debut:'2026-12-12T10:00:00Z',statut:'confirme',termine_at:null}];
    expect(joursMissionTerrain(missions,Date.parse('2026-12-07T09:00:00Z'))).toEqual(['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11','2026-12-12']);
  });
});

describe('Onglets du portail technicien', () => {
  const m = (statut: string, extra: { termine_at?: string | null; probleme?: boolean } = {}) => ({ statut, termine_at: extra.termine_at ?? null, probleme: extra.probleme ?? false });
  it('classe chaque chantier dans un seul onglet', () => {
    expect(ongletMission(m('planifie'))).toBe('a_faire');
    expect(ongletMission(m('confirme'))).toBe('a_faire');
    expect(ongletMission(m('en_cours'))).toBe('en_cours');
    expect(ongletMission(m('en_pause'))).toBe('probleme');
    expect(ongletMission(m('termine'))).toBe('termine');
    expect(ongletMission(m('en_cours', { termine_at: '2026-12-07T10:00:00Z' }))).toBe('termine');
    expect(ongletMission(m('annule'))).toBeNull();
  });
  it('range les rendez-vous dépassés non faits et les non réalisés dans À replanifier', () => {
    const maintenant = Date.parse('2026-12-20T10:00:00Z');
    const passe = { ...m('confirme'), date_debut: '2026-12-19T09:00:00Z', demarre_at: null };
    expect(ongletMission(passe, maintenant)).toBe('a_replanifier');
    expect(ongletMission({ ...passe, probleme: true }, maintenant)).toBe('a_replanifier');
    expect(ongletMission({ ...passe, demarre_at: '2026-12-19T09:05:00Z', statut: 'en_pause' }, maintenant)).toBe('probleme');
    expect(ongletMission({ ...passe, date_debut: '2026-12-21T09:00:00Z' }, maintenant)).toBe('a_faire');
    expect(ongletMission({ ...passe, statut: 'non_realise' }, maintenant)).toBe('a_replanifier');
  });
  it('place un chantier signalé dans Problématique tant qu\'il n\'est pas terminé', () => {
    expect(ongletMission(m('planifie', { probleme: true }))).toBe('probleme');
    expect(ongletMission(m('en_pause', { probleme: true }))).toBe('probleme');
    expect(ongletMission(m('termine', { probleme: true }))).toBe('termine');
  });
  it('compte les chantiers par onglet sans les annulés', () => {
    expect(compterOngletsMission([m('planifie'), m('confirme'), m('en_cours'), m('en_pause'), m('non_realise'), m('termine'), m('annule'), m('en_cours', { probleme: true })])).toEqual({ a_faire: 2, en_cours: 1, termine: 1, probleme: 2, a_replanifier: 1 });
  });
  it('propose le premier chantier à faire par date, même hors de la semaine affichée', () => {
    const missions = [
      { ...m('confirme'), id: 'suivant', date_debut: '2026-12-09T09:00:00Z' },
      { ...m('planifie'), id: 'prochain', date_debut: '2026-12-08T09:00:00Z' },
      { ...m('en_cours'), id: 'encours', date_debut: '2026-12-07T09:00:00Z' },
    ];
    expect(prochaineMission(missions, maintenant)?.id).toBe('prochain');
  });
  it('ne propose jamais un chantier terminé, annulé, en cours, en pause ou problématique comme prochain à faire', () => {
    const missions = [
      { ...m('termine'), id: 'termine', date_debut: '2026-12-01T09:00:00Z' },
      { ...m('annule'), id: 'annule', date_debut: '2026-12-02T09:00:00Z' },
      { ...m('en_cours'), id: 'encours', date_debut: '2026-12-03T09:00:00Z' },
      { ...m('en_pause'), id: 'pause', date_debut: '2026-12-04T09:00:00Z' },
      { ...m('planifie', { probleme: true }), id: 'probleme', date_debut: '2026-12-05T09:00:00Z' },
    ];
    expect(prochaineMission(missions)).toBeNull();
  });
});

describe('Chantier ouvert à l’arrivée dans le portail', () => {
  const m = (id: string, date_debut: string, statut = 'confirme', termine_at: string | null = null) => ({ id, date_debut, statut, termine_at, probleme: false });
  const matin = new Date('2026-12-08T07:00:00Z').getTime();
  it('ouvre le premier rendez-vous du jour, puis le suivant une fois le premier clôturé', () => {
    const jour = [m('demain', '2026-12-09T08:00:00Z'), m('deuxieme', '2026-12-08T13:00:00Z'), m('premier', '2026-12-08T08:00:00Z'), m('ancien', '2026-12-01T08:00:00Z')];
    expect(missionDuJour(jour, matin)?.id).toBe('premier');
    const apres = jour.map(x => x.id === 'premier' ? { ...x, statut: 'termine', termine_at: '2026-12-08T11:00:00Z' } : x);
    expect(missionDuJour(apres, matin)?.id).toBe('deuxieme');
  });
  it('garde ouvert le chantier déjà en cours', () => {
    expect(missionDuJour([m('premier', '2026-12-08T08:00:00Z'), m('encours', '2026-12-08T13:00:00Z', 'en_cours')], matin)?.id).toBe('encours');
  });
  it('sans chantier aujourd’hui, ouvre le prochain à venir', () => {
    expect(missionDuJour([m('ancien', '2026-12-01T08:00:00Z'), m('demain', '2026-12-09T08:00:00Z')], matin)?.id).toBe('demain');
    expect(missionDuJour([], matin)).toBeNull();
  });
});

describe('Affectation depuis Planning', () => {
  const portail = [{id:'a',nom:'ALTAJ'},{id:'l',nom:'LASSANA'},{id:'r',nom:'Rayen'}];
  it('retrouve le portail du technicien à partir du nom du Planning', () => {
    expect(technicienPortailPourNom('Altaj Mohamed', portail)?.id).toBe('a');
    expect(technicienPortailPourNom('rayen', portail)?.id).toBe('r');
    expect(memeTechnicien('LASSANA', 'Lassana Thiam')).toBe(true);
  });
  it('ne donne aucun accès sans nom, pour un inconnu ou en cas d’homonymes', () => {
    expect(technicienPortailPourNom(null, portail)).toBeNull();
    expect(technicienPortailPourNom('Paul Martin', portail)).toBeNull();
    expect(technicienPortailPourNom('Altaj Mohamed', [...portail, {id:'x',nom:'Altaj Bis'}])).toBeNull();
    expect(memeTechnicien(null, null)).toBe(false);
  });
});
