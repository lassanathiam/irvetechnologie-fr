import { expect, it as test } from 'bun:test';
import { responsablePartenaire, lienAppelTechnicien } from './responsable-partenaire';
const contacts = [{id:'a',nom:'Rayen',telephone:'06 12 34 56 78',actif:true},{id:'b',nom:'LASSANA',telephone:'07 68 08 43 67',actif:true}];
test('le responsable réel prime sur un nom périmé',()=>expect(responsablePartenaire({mission_technicien_id:'a',technicien:'LASSANA'},contacts)).toEqual({technicien:'Rayen',technicien_telephone:'06 12 34 56 78'}));
test('la réaffectation change le nom et le numéro ensemble',()=>expect(responsablePartenaire({mission_technicien_id:'b',technicien:'Rayen'},contacts)).toEqual({technicien:'LASSANA',technicien_telephone:'07 68 08 43 67'}));
test('sans affectation aucun numéro n’est exposé',()=>expect(responsablePartenaire({mission_technicien_id:null,technicien:null},contacts)).toEqual({technicien:null,technicien_telephone:null}));
test('un ID inconnu ne récupère pas le téléphone d’un homonyme',()=>expect(responsablePartenaire({mission_technicien_id:'autre',technicien:'Rayen'},contacts).technicien_telephone).toBeNull());
test('une affectation Planning seule utilise uniquement un nom exact unique',()=>{
 expect(responsablePartenaire({technicien:' rayen '},contacts).technicien_telephone).toBe('06 12 34 56 78');
 expect(responsablePartenaire({technicien:'Ray'},contacts).technicien_telephone).toBeNull();
 expect(responsablePartenaire({technicien:'Rayen'},[...contacts,{...contacts[0]!,id:'c'}]).technicien_telephone).toBeNull();
});
test('un accès révoqué ne communique plus de numéro',()=>expect(responsablePartenaire({mission_technicien_id:'a'},contacts.map(t=>({...t,actif:false}))).technicien_telephone).toBeNull());
test('le lien téléphonique conserve le numéro sans caractères dangereux',()=>{
 expect(lienAppelTechnicien('07 68 08 43 67')).toBe('tel:0768084367');
 expect(lienAppelTechnicien('+33 (6) 12-34-56-78')).toBe('tel:+33612345678');
 expect(lienAppelTechnicien('javascript:alert(1)')).toBeNull();
 expect(lienAppelTechnicien(null)).toBeNull();
});
