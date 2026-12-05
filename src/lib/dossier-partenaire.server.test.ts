import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { dossierCompletPartenaire } from './dossier-partenaire.server';
const partenaire={id:'p',nom:'ENSIO',owner_user_id:'equipe'};
function base(rows:Record<string,unknown>[],photos:Record<string,unknown>[] = []) {
 const lectures:string[]=[];
 const tables:Record<string,Record<string,unknown>[]>={rendezvous:rows,rendezvous_photos:photos,donneurs_ordre:[],attachements_travaux:[{id:'att',numero:'AT-1',client_nom:'ENSIO',created_by:'equipe',sent_at:'2026-12-05',statut:'facture',rendezvous_id:'rdv',facture_id:'f1'},{id:'autre-att',client_nom:'AUTRE CLIENT',created_by:'equipe',sent_at:'2026-12-05',statut:'facture',rendezvous_id:'rdv',facture_id:'f2'}],factures:[{id:'f1',numero:'F-1',statut:'validee',created_by:'equipe'},{id:'f2',numero:'FACTURE PRIVEE',statut:'validee'}]};
 const db={storage:{from:(_bucket:string)=>({createSignedUrl:async(path:string,_duree:number)=>({data:{signedUrl:'https://fichier.test/'+path},error:null})})},from(table:string){lectures.push(table);let data=tables[table]??[];
  const q={select:(_s:string)=>q,eq:(k:string,v:unknown)=>{data=data.filter(r=>r[k]===v);return q;},neq:(k:string,v:unknown)=>{data=data.filter(r=>r[k]!==v);return q;},not:(k:string,_o:string,v:unknown)=>{data=data.filter(r=>r[k]!==v);return q;},in:(k:string,ids:string[])=>{data=data.filter(r=>ids.includes(String(r[k])));return q;},order:(_k:string,_o?:unknown)=>q,limit:(_n:number)=>q,maybeSingle:()=>Promise.resolve({data:data[0]??null,error:null}),single:()=>Promise.resolve({data:data[0]??null,error:null}),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve(resolve({data,error:null}))};return q;
 }} as unknown as SupabaseClient<Database>;
 return {db,lectures};
}
it('refuse un chantier d’un autre partenaire avant toute lecture de pièces',async()=>{
 const {db,lectures}=base([{id:'rdv',partenaire_id:'autre',statut:'termine'}]);
 let refuse=false;try{await dossierCompletPartenaire(db,partenaire,'rdv');}catch{refuse=true;}
 expect(refuse).toBe(true);expect(lectures).toEqual(['rendezvous']);
});
it('refuse un chantier non terminé sans lire les pièces',async()=>{
 const {db,lectures}=base([{id:'rdv',partenaire_id:'p',statut:'en_cours'}]);
 let refuse=false;try{await dossierCompletPartenaire(db,partenaire,'rdv');}catch{refuse=true;}
 expect(refuse).toBe(true);expect(lectures).toEqual(['rendezvous']);
});
it('exporte seulement l’attachement envoyé et la facture du bon client',async()=>{
 const {db}=base([{id:'rdv',partenaire_id:'p',statut:'termine',client_nom:'Client essai'}]);
 const d=await dossierCompletPartenaire(db,partenaire,'rdv');
 expect(d.attachements.map(a=>a.doc.numero)).toEqual(['AT-1']);
 expect(d.factures.map(f=>f.doc.numero)).toEqual(['F-1']);
});
it('un export financier ne lit ni les photos ni les rapports',async()=>{
 const {db,lectures}=base([{id:'rdv',partenaire_id:'p',statut:'termine'}]);
 const d=await dossierCompletPartenaire(db,partenaire,'rdv','factures');
 expect(d.factures.length).toBe(1);
 expect(lectures.includes('rendezvous_photos')).toBe(false);
 expect(lectures.includes('rapport_remplis')).toBe(false);
});

it('une photo réutilisée dans le PV garde ses deux catégories sans doublon de fichier',async()=>{
 const {db}=base([{id:'rdv',partenaire_id:'p',statut:'termine'}],[{id:'photo1',rendezvous_id:'rdv',path:'image.jpg',categorie:'arrivee'},{id:'photo2',rendezvous_id:'rdv',path:'image.jpg',categorie:'total_borne'}]);
 const d=await dossierCompletPartenaire(db,partenaire,'rdv');
 expect(d.fichiers.length).toBe(1);
 expect(d.photosCri.map(p=>p.categorie)).toEqual(['arrivee','total_borne']);
 expect(d.photosCri[0]?.url).toBe(d.photosCri[1]?.url);
});
