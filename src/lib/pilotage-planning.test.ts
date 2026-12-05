import { describe, expect, it } from 'bun:test';
import { correspondPilotage } from './pilotage-planning';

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