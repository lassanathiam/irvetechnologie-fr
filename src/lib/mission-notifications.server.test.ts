import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { lireNotificationsMission, marquerNotificationsMission } from './mission-notifications.server';

function scenario() {
  const rows=[
    {id:'moi',technicien_id:'a',rendezvous_id:'r1',titre:'Chantier terminé',message:'Dossier 1',type:'termine',created_at:'2026-12-06T12:00:00Z',lu_at:null,rendezvous:{mission_technicien_id:'a',archive:false}},
    {id:'autre',technicien_id:'b',rendezvous_id:'r2',titre:'Travaux en pause',message:'Dossier 2',type:'pause',created_at:'2026-12-06T12:00:00Z',lu_at:null,rendezvous:{mission_technicien_id:'b',archive:false}},
    {id:'transfere',technicien_id:'a',rendezvous_id:'r3',titre:'Arrivée enregistrée',message:'Ancien dossier',type:'demarrage',created_at:'2026-12-06T12:00:00Z',lu_at:null,rendezvous:{mission_technicien_id:'b',archive:false}},
  ] as Record<string,unknown>[];
  const db={from:()=>{
    let data=rows,patch:Record<string,unknown>|null=null;
    const valeur=(r:Record<string,unknown>,k:string)=>k.split('.').reduce<unknown>((v,cle)=>v&&typeof v==='object'?(v as Record<string,unknown>)[cle]:undefined,r);
    const q={select:()=>q,eq:(k:string,v:unknown)=>{data=data.filter(r=>valeur(r,k)===v);return q;},in:(k:string,ids:string[])=>{data=data.filter(r=>ids.includes(String(r[k])));return q;},is:(k:string,v:unknown)=>{data=data.filter(r=>r[k]===v);return q;},order:()=>q,limit:()=>q,update:(v:Record<string,unknown>)=>{patch=v;return q;},then:(resolve:(v:unknown)=>unknown)=>{if(patch)for(const r of data)Object.assign(r,patch);return Promise.resolve(resolve({data,error:null}));}};
    return q;
  }} as unknown as SupabaseClient<Database>;
  return {db,rows};
}
it('la cloche ne retourne que les événements du technicien sur ses dossiers actuels',async()=>{
  const {db}=scenario();
  expect((await lireNotificationsMission(db,'a')).map(n=>n.id)).toEqual(['moi']);
});
it('marquer comme lu conserve l’historique et ne modifie ni un autre technicien ni un dossier transféré',async()=>{
  const {db,rows}=scenario();
  await marquerNotificationsMission(db,'a',['moi','autre','transfere']);
  expect(Boolean(rows[0]?.['lu_at'])).toBe(true);
  expect(rows[1]?.['lu_at']).toBeNull();
  expect(rows[2]?.['lu_at']).toBeNull();
  expect(rows.length).toBe(3);
});