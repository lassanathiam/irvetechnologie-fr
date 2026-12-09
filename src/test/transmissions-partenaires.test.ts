import { describe, expect, it } from 'bun:test';
import { choixTransmissionValide, notificationEquipeTransmission } from '@/lib/transmissions-partenaires';

describe('planning interne du partenaire', () => {
  it('ne demande aucune action à IRVE pour un planning interne', () => {
    expect(notificationEquipeTransmission(true)).toBe(false);
    expect(notificationEquipeTransmission(false)).toBe(true);
  });

  it('réserve le planning interne à une création directe de rendez-vous', () => {
    expect(choixTransmissionValide('planning', 'direct', true)).toBe(true);
    expect(choixTransmissionValide('fiche', 'direct', true)).toBe(false);
    expect(choixTransmissionValide('planning', 'equipe', true)).toBe(false);
  });
});

import { lireRdvSansIA } from '@/lib/import-chantier-local';
import { dateParisImport } from '@/lib/transmissions-partenaires';
import { chantierFicheAutomatique, classerChantiers } from '@/lib/fiche-match';
it('conserve les heures séparées et la fin du rendez-vous du partenaire',()=>{
 const [r]=lireRdvSansIA('Client;Adresse;Date RDV;Horaire début;Horaire fin\nClaire Martin;12 rue des Lilas;10/12/2026;09h30;11h00');
 expect(r?.date_debut).toBe('2026-12-10T09:30');
 expect(r?.creneau_fin).toBe('11:00');
 expect(dateParisImport(r!.date_debut!)).toBe('2026-12-10T08:30:00.000Z');
});
it('conserve une date avec heure dans une seule colonne',()=>{
 const [r]=lireRdvSansIA('Client;Adresse;Date\nClaire Martin;12 rue des Lilas;10/12/2026 14:15');
 expect(r?.date_debut).toBe('2026-12-10T14:15');
});
it('rapproche les fiches reconnues sans sélection manuelle',()=>{
 const s=classerChantiers({client_nom:'Claire Martin',adresse:'12 rue des Lilas',cp_ville:'44300 Nantes'},[{id:'a',client_nom:'Claire Martin',adresse:'12 rue des Lilas',cp_ville:'44300 Nantes',date_debut:''},{id:'b',client_nom:'Paul Bernard',adresse:'18 rue du Port',cp_ville:'44000 Nantes',date_debut:''}]);
 expect(chantierFicheAutomatique(s)).toBe('a');
});
it('ne choisit pas silencieusement entre deux chantiers identiques',()=>{
 expect(chantierFicheAutomatique([{id:'a',score:100},{id:'b',score:100}])).toBe('');
 expect(chantierFicheAutomatique([{id:'a',score:40}])).toBe('');
});
