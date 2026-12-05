import { it, expect } from 'bun:test';
import { transmissionRecevable } from './transmissions-partenaires';
it('une fiche doit être rattachée à un chantier', () => {
 expect(transmissionRecevable('fiche','etude.pdf',500,null)).toBe(false);
 expect(transmissionRecevable('fiche','etude.pdf',500,'rdv')).toBe(true);
});
it('un planning peut concerner plusieurs chantiers', () => {
 expect(transmissionRecevable('planning','semaine.xlsx',500,null)).toBe(true);
});
it('refuse fichiers exécutables et fichiers trop volumineux', () => {
 expect(transmissionRecevable('planning','script.html',500,null)).toBe(false);
 expect(transmissionRecevable('planning','planning.pdf',9*1024*1024,null)).toBe(false);
});
import { dateParisImport } from './transmissions-partenaires';
it('les heures du planning sont des heures de Paris en hiver et été',()=>{
 expect(dateParisImport('2026-12-09T09:00')).toBe('2026-12-09T08:00:00.000Z');
 expect(dateParisImport('2026-07-09T09:00')).toBe('2026-07-09T07:00:00.000Z');
});
