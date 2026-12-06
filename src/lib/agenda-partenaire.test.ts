import { expect, it as test } from 'bun:test';
import { etatIntervention, filtrerAgenda, jourParis, listerTechniciensAgenda } from './agenda-partenaire';
const filtre = {periode:'semaine',date:'2026-12-05',technicien:'',etat:'demarres'};
test('la semaine court du lundi au dimanche sur le démarrage réel', () => {
 const dossiers = [
  {id:'ancien-rdv',date_debut:'2026-11-01T08:00:00Z',demarre_at:'2026-12-04T08:00:00Z'},
  {id:'non-demarre',date_debut:'2026-12-04T08:00:00Z'},
  {id:'suivante',date_debut:'2026-12-07T08:00:00Z',demarre_at:'2026-12-07T08:00:00Z'},
 ];
 expect(filtrerAgenda(dossiers,filtre).map(d=>d.id)).toEqual(['ancien-rdv']);
});
test('mois et technicien ne mélangent pas les affectations', () => {
 const dossiers=[{id:'a',date_debut:'2026-12-20T08:00:00Z',demarre_at:'2026-12-20T08:00:00Z',technicien:'Rayen'}, {id:'b',date_debut:'2026-12-20T08:00:00Z',demarre_at:'2026-12-20T08:00:00Z',technicien:'Lassana'}];
 expect(filtrerAgenda(dossiers,{...filtre,periode:'mois',technicien:'Rayen'}).map(d=>d.id)).toEqual(['a']);
 expect(filtrerAgenda(dossiers,{...filtre,periode:'mois'}).length).toBe(2);
});
test('les difficultés restent accessibles hors période et les annulés sont exclus', () => {
 const dossiers=[{date_debut:'2026-10-01',statut:'en_pause'}, {date_debut:'2026-10-01',statut:'annule',probleme:true}];
 expect(filtrerAgenda(dossiers,{...filtre,periode:'tous',etat:'probleme'}).length).toBe(1);
});
test('une clôture prime sur un ancien problème', () => {
 expect(etatIntervention({date_debut:'2026-12-04',statut:'termine',probleme:true})).toBe('termine');
 expect(etatIntervention({date_debut:'2026-12-04',demarre_at:'2026-12-04',statut:'planifie'})).toBe('partiel');
});
test('la date est celle de Paris', () => expect(jourParis('2026-12-04T23:30:00Z')).toBe('2026-12-05'));
test('un problème avant démarrage ne reste pas présenté comme planifié', () => {
 expect(etatIntervention({date_debut:'2026-12-05',probleme:true,statut:'planifie'})).toBe('probleme');
});
test('regroupe LASSANA et Lassana Thiam dans la liste et le filtre technicien', () => {
 const dossiers=[
  {id:'1',date_debut:'2026-12-07T08:00:00Z',demarre_at:'2026-12-07T08:00:00Z',technicien:'LASSANA'},
  {id:'2',date_debut:'2026-12-08T08:00:00Z',demarre_at:'2026-12-08T08:00:00Z',technicien:'Lassana Thiam'},
  {id:'3',date_debut:'2026-12-09T08:00:00Z',demarre_at:'2026-12-09T08:00:00Z',technicien:'Altaj Mohamed'},
 ];
 expect(listerTechniciensAgenda(dossiers)).toEqual(['Altaj Mohamed', 'Lassana Thiam']);
 expect(filtrerAgenda(dossiers,{...filtre,periode:'mois',technicien:'Lassana Thiam'}).map(d=>d.id)).toEqual(['1','2']);
});
