import { describe, expect, it } from 'bun:test';
import { dansDatesPlanning, cleMoisPlanning, dansMoisPlanning, lundiPlanning, correspondPilotage, categoriePlanning, visibleCartePlanning, correspondAffectationPlanning } from './pilotage-planning';

describe('pilotage opérationnel sans changement des historiques', () => {
  it('conserve tous les historiques dans la vue globale', () => {
    expect(correspondPilotage({ statut: 'annule', archive: true }, 'tous')).toBe(true);
  });
  it('retrouve les travaux terminés même archivés', () => {
    expect(correspondPilotage({ statut: 'realise', archive: true }, 'termines')).toBe(true);
    expect(correspondPilotage({ statut: 'en_cours' }, 'termines')).toBe(false);
  });
  it('ne confond pas pause et travaux en cours', () => {
    expect(correspondPilotage({ statut: 'en_pause' }, 'en_cours')).toBe(false);
    expect(correspondPilotage({ statut: 'en_cours' }, 'en_cours')).toBe(true);
  });
  it('montre les problèmes et les pauses', () => {
    expect(correspondPilotage({ statut: 'en_pause' }, 'problemes')).toBe(true);
    expect(correspondPilotage({ statut: 'termine', probleme: true }, 'problemes')).toBe(true);
    expect(correspondPilotage({ statut: 'planifie' }, 'problemes')).toBe(false);
  });
  it('repère les dates à fixer sans remettre un terminé à planifier', () => {
    expect(correspondPilotage({ statut: 'planifie', date_a_confirmer: true }, 'a_planifier')).toBe(true);
    expect(correspondPilotage({ statut: 'termine', date_a_confirmer: true }, 'a_planifier')).toBe(false);
  });
  it('affiche les affectations sans les utiliser comme autorisation', () => {
    expect(correspondPilotage({ statut: 'planifie', mission_technicien_id: 'tech' }, 'affectes')).toBe(true);
    expect(correspondPilotage({ statut: 'planifie', technicien: 'Lassana' }, 'affectes')).toBe(true);
    expect(correspondPilotage({ statut: 'planifie', technicien: '' }, 'affectes')).toBe(false);
    expect(correspondPilotage({ statut: 'annule', technicien: 'Lassana' }, 'affectes')).toBe(false);
  });
});

describe('classement du Planning de gestion', () => {
  it('range les problèmes et les pauses dans des catégories distinctes', () => {
    expect(categoriePlanning({ statut: 'en_pause', probleme: true })).toBe('problemes');
    expect(categoriePlanning({ statut: 'en_pause' })).toBe('partiels');
    expect(categoriePlanning({ statut: 'confirme', demarre_at: '2026-12-01' })).toBe('partiels');
    expect(categoriePlanning({ statut: 'en_cours', demarre_at: '2026-12-01' })).toBe('en_cours');
  });
  it('distingue terminé et clôturé sans perdre les archives', () => {
    expect(categoriePlanning({ statut: 'termine' })).toBe('termines');
    expect(categoriePlanning({ statut: 'termine', archive: true, probleme: true })).toBe('clotures');
    expect(categoriePlanning({ statut: 'termine', retour_complete_at: '2026-12-01', chantier_valide: true })).toBe('clotures');
    expect(categoriePlanning({ statut: 'annule', archive: true })).toBe('annules');
  });
  it('ne garde aucun clôturé ou terminé sur la carte', () => {
    expect(visibleCartePlanning({ statut: 'planifie', archive: true })).toBe(false);
    expect(visibleCartePlanning({ statut: 'planifie', statut_facturation: 'paye' })).toBe(false);
    expect(visibleCartePlanning({ statut: 'planifie', termine_at: '2026-12-01' })).toBe(false);
    expect(visibleCartePlanning({ statut: 'termine' })).toBe(false);
    expect(visibleCartePlanning({ statut: 'en_pause', probleme: true })).toBe(true);
  });
  it('filtre les affectations explicites sans modifier les droits', () => {
    expect(correspondAffectationPlanning({ statut: 'planifie', mission_technicien_id: 'rayen' }, 'affectes')).toBe(true);
    expect(correspondAffectationPlanning({ statut: 'planifie', technicien: '   ' }, 'non_affectes')).toBe(true);
    expect(correspondAffectationPlanning({ statut: 'planifie', technicien: 'Altaj' }, 'non_affectes')).toBe(false);
    expect(categoriePlanning({ statut: 'planifie', technicien: 'Altaj' })).toBe('programmes');
    expect(categoriePlanning({ statut: 'planifie' })).toBe('a_affecter');
  });
});
describe('période du Planning', () => {
  it('ne garde dans le mois en cours que les rendez-vous datés de ce mois', () => {
    const ref = new Date(2026, 11, 8);
    expect(dansMoisPlanning('2026-12-01T09:00:00', ref)).toBe(true);
    expect(dansMoisPlanning('2026-12-31T17:00:00', ref)).toBe(true);
    expect(dansMoisPlanning('2026-11-30T09:00:00', ref)).toBe(false);
    expect(dansMoisPlanning('2027-12-08T09:00:00', ref)).toBe(false);
    expect(dansMoisPlanning(null, ref)).toBe(false);
  });
  it('range chaque rendez-vous dans la semaine de son lundi', () => {
    expect(lundiPlanning('2026-12-08T09:00:00')).toBe('2026-12-07');
    expect(lundiPlanning('2026-12-13T09:00:00')).toBe('2026-12-07');
    expect(lundiPlanning('2026-12-07T09:00:00')).toBe('2026-12-07');
  });
});

describe('période entre deux dates', () => {
  it('inclut les deux jours choisis et exclut le reste', () => {
    expect(dansDatesPlanning('2026-11-10T08:00:00', '2026-11-10', '2026-11-20')).toBe(true);
    expect(dansDatesPlanning('2026-11-20T18:00:00', '2026-11-10', '2026-11-20')).toBe(true);
    expect(dansDatesPlanning('2026-11-21T08:00:00', '2026-11-10', '2026-11-20')).toBe(false);
    expect(dansDatesPlanning('2026-11-09T08:00:00', '2026-11-10', '2026-11-20')).toBe(false);
    expect(dansDatesPlanning('2026-11-09T08:00:00', undefined, '2026-11-20')).toBe(true);
    expect(dansDatesPlanning(null, '2026-11-10', '2026-11-20')).toBe(false);
  });
  it('donne le mois du rendez-vous', () => {
    expect(cleMoisPlanning('2026-11-30T09:00:00')).toBe('2026-11');
    expect(cleMoisPlanning(null)).toBeNull();
  });
});
