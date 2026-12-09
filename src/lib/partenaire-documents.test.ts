import { it,expect } from 'bun:test';
import { factureDirectePartenaireAutorisee, documentPartenaireAutorise } from './partenaire-documents';
const a={client_nom:'ENSIO SAS',created_by:'equipe',sent_at:'2026-12-05',statut:'envoye'};
const clients=new Set(['ENSIO']);
it('expose uniquement les documents envoyés à ce partenaire par son équipe',()=>{
 expect(documentPartenaireAutorise(a,clients,'equipe')).toBe(true);
 expect(documentPartenaireAutorise({...a,client_nom:'PURENERGIES'},clients,'equipe')).toBe(false);
 expect(documentPartenaireAutorise({...a,created_by:'autre-equipe'},clients,'equipe')).toBe(false);
});
it('ne montre jamais les brouillons, annulations ou documents sans équipe vérifiée',()=>{
 expect(documentPartenaireAutorise({...a,sent_at:null},clients,'equipe')).toBe(false);
 expect(documentPartenaireAutorise({...a,statut:'annule'},clients,'equipe')).toBe(false);
 expect(documentPartenaireAutorise(a,clients,null)).toBe(false);
});

it('montre au partenaire sa facture de vente directe, jamais celle d’un autre client ni un brouillon',()=>{
 const ids=new Set(['ICR ENERGY SYSTEM']);
 const f={client_nom:'ICR Energy System',created_by:'equipe',statut:'payee',attachement_id:null};
 expect(factureDirectePartenaireAutorisee(f,ids,'equipe')).toBe(true);
 expect(factureDirectePartenaireAutorisee({...f,client_nom:'M. Dupont'},ids,'equipe')).toBe(false);
 expect(factureDirectePartenaireAutorisee({...f,statut:'brouillon'},ids,'equipe')).toBe(false);
 expect(factureDirectePartenaireAutorisee({...f,statut:'annulee'},ids,'equipe')).toBe(false);
 expect(factureDirectePartenaireAutorisee({...f,created_by:'autre'},ids,'equipe')).toBe(false);
 expect(factureDirectePartenaireAutorisee({...f,attachement_id:'a'},ids,'equipe')).toBe(false);
});
