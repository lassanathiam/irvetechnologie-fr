import { describe, expect, it } from 'bun:test';
import {
  avancementJour,
  chantiersDuJour,
  cleJour,
  compterParCategorie,
  compterParOperateur,
  compterParTechnicien,
  estAujourdhui,
  filtrerPeriodeControle,
  kmDuJour,
  prochainsChantiers,
  prochainsParJour,
  departementChantier,
  type ChantierControle,
} from './centre-controle';

const jour = (heure: number, minute = 0) => new Date(2026, 11, 6, heure, minute).toISOString();
const lendemain = (heure: number) => new Date(2026, 11, 7, heure).toISOString();

const rdv = (sur: Partial<ChantierControle> & { id: string; date_debut: string }): ChantierControle => ({
  statut: 'planifie',
  client_nom: null,
  cp_ville: null,
  technicien: null,
  mission_technicien_id: null,
  reseau_client: null,
  partenaire: null,
  lat: null,
  lng: null,
  distance_km: null,
  termine_at: null,
  demarre_at: null,
  probleme: null,
  archive: null,
  statut_facturation: null,
  retour_complete_at: null,
  chantier_valide: null,
  date_a_confirmer: null,
  ...sur,
});

describe('clé de journée du centre de contrôle', () => {
  it('range un chantier tardif dans sa journée locale', () => {
    expect(cleJour(jour(20))).toBe('2026-12-06');
    expect(estAujourdhui(jour(20), new Date(2026, 11, 6, 23, 30))).toBe(true);
    expect(estAujourdhui(lendemain(1), new Date(2026, 11, 6, 23, 30))).toBe(false);
  });
});

describe('rendez-vous du jour', () => {
  const rows = [
    rdv({ id: 'a', date_debut: jour(9), client_nom: 'Dupont' }),
    rdv({ id: 'b', date_debut: jour(14) }),
    rdv({ id: 'c', date_debut: jour(16), statut: 'annule' }),
    rdv({ id: 'd', date_debut: lendemain(9) }),
  ];
  const ref = new Date(2026, 11, 6, 12, 0);

  it('garde la journée et retire les annulations', () => {
    expect(chantiersDuJour(rows, ref).map((r) => r.id)).toEqual(['a', 'b']);
  });

  it('compte les terminés sur la date de fin, jamais sur la facturation', () => {
    const avance = avancementJour([
      rdv({ id: 'a', date_debut: jour(9), termine_at: jour(10) }),
      rdv({ id: 'b', date_debut: jour(14), statut_facturation: 'facture' }),
      rdv({ id: 'c', date_debut: jour(16), statut: 'realise' }),
    ]);
    expect(avance).toEqual({ total: 3, termines: 2, restants: 1, pourcentage: 67 });
  });

  it('ne divise pas par zéro sur une journée vide', () => {
    expect(avancementJour([])).toEqual({ total: 0, termines: 0, restants: 0, pourcentage: 0 });
  });
});

describe('catégories et équipes du jour', () => {
  const rows = [
    rdv({ id: 'a', date_debut: jour(9), probleme: true, technicien: 'Lassana Thiam' }),
    rdv({ id: 'b', date_debut: jour(10), technicien: 'Lassana Thiam' }),
    rdv({ id: 'c', date_debut: jour(14) }),
  ];

  it('place un chantier signalé en problématique et retire les catégories vides', () => {
    const categories = compterParCategorie(rows, new Date(2026, 11, 6, 12).getTime());
    expect(categories.map((c) => [c.id, c.total])).toEqual([
      ['problemes', 1],
      ['a_affecter', 1],
      ['programmes', 1],
    ]);
  });

  it('regroupe les sans-technicien sous « À affecter »', () => {
    expect(compterParTechnicien(rows)).toEqual([
      { nom: 'Lassana Thiam', total: 2, termines: 0, cadence: 0 },
      { nom: 'À affecter', total: 1, termines: 0, cadence: 0 },
    ]);
  });

  it('fusionne prénom seul et nom complet sous un seul technicien', () => {
    const res = compterParTechnicien([
      rdv({ id: '1', date_debut: jour(9), technicien: 'Lassana Thiam', statut: 'termine' }),
      rdv({ id: '2', date_debut: jour(10), technicien: 'LASSANA' }),
      rdv({ id: '3', date_debut: jour(11), technicien: 'Altaj Mohamed' }),
      rdv({ id: '4', date_debut: jour(12), technicien: 'ALTAJ' }),
    ]);
    expect(res).toEqual([
      { nom: 'Altaj Mohamed', total: 2, termines: 0, cadence: 0 },
      { nom: 'Lassana Thiam', total: 2, termines: 1, cadence: 1 },
    ]);
  });
  it('conserve Rayen dans l’équipe même sans rendez-vous sur la période choisie', () => {
    const res = compterParTechnicien([rdv({ id: '1', date_debut: jour(9), technicien: 'LASSANA' })], ['Lassana Thiam', 'Rayen']);
    expect(res).toEqual([
      { nom: 'Lassana Thiam', total: 1, termines: 0, cadence: 0 },
      { nom: 'Rayen', total: 0, termines: 0, cadence: 0 },
    ]);
    const semaine = filtrerPeriodeControle([rdv({ id: 'rayen', date_debut: lendemain(8), technicien: 'Rayen' })], 'semaine', new Date(2026, 11, 6));
    expect(compterParTechnicien(semaine, ['Rayen'])).toEqual([{ nom: 'Rayen', total: 1, termines: 0, cadence: 0 }]);
  });
});

describe('opérateurs et prochains rendez-vous', () => {
  it('ramène les orthographes au libellé officiel', () => {
    const compte = compterParOperateur([
      rdv({ id: 'a', date_debut: jour(9), reseau_client: 'time to plug' }),
      rdv({ id: 'b', date_debut: jour(10), reseau_client: 'TIME2PLUG' }),
      rdv({ id: 'c', date_debut: jour(11), reseau_client: 'TOTAL ENERGIES' }),
      rdv({ id: 'd', date_debut: jour(12), reseau_client: '   ' }),
    ]);
    expect(compte).toEqual([
      { nom: 'TIME2PLUG', total: 2, enCours: 2, termines: 0 },
      { nom: 'TotalEnergies', total: 1, enCours: 1, termines: 0 },
    ]);
  });

  it('conserve un retard de moins de trente minutes puis le laisse passer', () => {
    const ref = new Date(2026, 11, 6, 12, 0);
    const rows = [
      rdv({ id: 'retard', date_debut: jour(11, 45) }),
      rdv({ id: 'loin', date_debut: jour(11, 0) }),
      rdv({ id: 'suivant', date_debut: jour(14) }),
      rdv({ id: 'annule', date_debut: jour(15), statut: 'annule' }),
    ];
    expect(prochainsChantiers(rows, ref, 2).map((r) => r.id)).toEqual(['retard', 'suivant']);
  });

  it('additionne les kilomètres enregistrés du jour', () => {
    expect(
      kmDuJour([
        rdv({ id: 'a', date_debut: jour(9), distance_km: 42 }),
        rdv({ id: 'b', date_debut: jour(14), distance_km: '18.4' }),
        rdv({ id: 'c', date_debut: jour(16) }),
      ]),
    ).toBe(60);
  });

  it('filtre les chantiers par période sans inclure les annulations', () => {
    const ref = new Date(2026, 11, 6, 12, 0);
    const rows = [
      rdv({ id: 'j', date_debut: new Date(2026, 11, 6, 9, 0).toISOString() }),
      rdv({ id: 's', date_debut: new Date(2026, 11, 9, 9, 0).toISOString() }),
      rdv({ id: 'm', date_debut: new Date(2026, 11, 20, 9, 0).toISOString() }),
      rdv({ id: 'autre', date_debut: new Date(2027, 0, 5, 9, 0).toISOString() }),
      rdv({ id: 'annule', date_debut: new Date(2026, 11, 8, 9, 0).toISOString(), statut: 'annule' }),
    ];
    expect(filtrerPeriodeControle(rows, 'jour', ref).map((r) => r.id)).toEqual(['j']);
    expect(filtrerPeriodeControle(rows, 'semaine', ref).map((r) => r.id)).toEqual(['j', 's']);
    expect(filtrerPeriodeControle(rows, 'mois', ref).map((r) => r.id)).toEqual(['j', 's', 'm']);
    expect(filtrerPeriodeControle(rows, 'tous', ref).map((r) => r.id)).toEqual(['j', 's', 'm', 'autre']);
  });
});

describe('enrichissements centre de contrôle', () => {
  it('opérateurs : sépare en cours et terminés', () => {
    const c = compterParOperateur([
      rdv({ id: '1', date_debut: jour(9), reseau_client: 'BUMP' }),
      rdv({ id: '2', date_debut: jour(10), reseau_client: 'BUMP', statut: 'termine' }),
    ]);
    expect(c[0]).toEqual({ nom: 'BUMP', total: 2, enCours: 1, termines: 1 });
  });
  it('plage de dates saisie, bornes incluses', () => {
    const rows = [
      rdv({ id: '1', date_debut: new Date(2026, 11, 7, 9).toISOString() }),
      rdv({ id: '2', date_debut: new Date(2026, 11, 10, 9).toISOString() }),
    ];
    const r = filtrerPeriodeControle(rows, 'dates', new Date(2026, 11, 6), { debut: '2026-12-07', fin: '2026-12-08' });
    expect(r.map((x) => x.id)).toEqual(['1']);
  });
  it('prochains rendez-vous sur une semaine, sans terminés', () => {
    const ref = new Date(2026, 11, 6, 8);
    const g = prochainsParJour([
      rdv({ id: '1', date_debut: new Date(2026, 11, 8, 9).toISOString() }),
      rdv({ id: '2', date_debut: new Date(2026, 11, 20, 9).toISOString() }),
      rdv({ id: '3', date_debut: new Date(2026, 11, 8, 10).toISOString(), statut: 'termine' }),
    ], ref);
    expect(g.flatMap((x) => x.items.map((i) => i.id))).toEqual(['1']);
  });
  it('département lu dans le code postal', () => {
    expect(departementChantier('44522 Mésanger')).toBe('44');
    expect(departementChantier('Nantes')).toBeNull();
  });
});

import { dossiersControle, motifIncidentControle } from './centre-controle';
it('les raccourcis du Centre ouvrent exactement les dossiers comptés, sans sortir de la sélection', () => {
  const rows=[{id:'1',date_debut:'2026-12-07T09:00:00Z',statut:'confirme',technicien:'LASSANA',reseau_client:'50FIVE'}, {id:'2',date_debut:'2026-12-08T09:00:00Z',statut:'termine',technicien:'Lassana Thiam',reseau_client:'50five'}, {id:'3',date_debut:'2026-12-09T09:00:00Z',statut:'en_pause',technicien:'Rayen',reseau_client:'DKV',probleme:true}];
  expect(dossiersControle(rows,{titre:'Terminé',type:'termines'}).map(r=>r.id)).toEqual(['2']);
  expect(dossiersControle(rows,{titre:'Restant',type:'restants'}).map(r=>r.id)).toEqual(['1','3']);
  expect(dossiersControle(rows,{titre:'Alertes',type:'alertes'}).map(r=>r.id)).toEqual(['3']);
  expect(dossiersControle(rows,{titre:'Pauses',type:'pauses'}).map(r=>r.id)).toEqual(['3']);
  expect(dossiersControle(rows,{titre:'Équipe',type:'equipe',valeur:'Lassana Thiam'}).map(r=>r.id)).toEqual(['1','2']);
  expect(dossiersControle(rows,{titre:'Opérateur',type:'operateur',valeur:'50FIVE'}).map(r=>r.id)).toEqual(['1','2']);
  expect(dossiersControle(rows,{titre:'Problèmes',type:'categorie',valeur:'problemes'}).map(r=>r.id)).toEqual(['3']);
});

it('sépare les pauses des problématiques tout en conservant les dossiers ayant les deux', () => {
  const rows = [
    rdv({id:'pause', date_debut:jour(9), statut:'en_pause'}),
    rdv({id:'probleme', date_debut:jour(10), probleme:true}),
    rdv({id:'deux', date_debut:jour(11), statut:'en_pause', probleme:true}),
    rdv({id:'normal', date_debut:jour(12)}),
  ];
  expect(dossiersControle(rows,{titre:'Pauses',type:'pauses'}).map(r=>r.id)).toEqual(['pause','deux']);
  expect(dossiersControle(rows,{titre:'Problématiques',type:'alertes'}).map(r=>r.id)).toEqual(['probleme','deux']);
  const selection = filtrerPeriodeControle(rows,'dates',new Date(),{debut:'2026-12-07',fin:'2026-12-08'});
  expect(dossiersControle(selection,{titre:'Pauses',type:'pauses'})).toEqual([]);
});

it('montre le motif enregistré ou indique son absence sans inventer de raison', () => {
  expect(motifIncidentControle(rdv({id:'p',date_debut:jour(9),statut:'en_pause',probleme_note:' Attente de matériel '}))).toBe('Attente de matériel');
  expect(motifIncidentControle(rdv({id:'e',date_debut:jour(9),probleme:true,probleme_note:' ',echec_motif:'Client absent'}))).toBe('Client absent');
  expect(motifIncidentControle(rdv({id:'vide',date_debut:jour(9),statut:'en_pause'}))).toBe('Motif non renseigné — à préciser avec l’équipe.');
  expect(motifIncidentControle(rdv({id:'normal',date_debut:jour(9),probleme_note:'Ancienne note'}))).toBeNull();
});
