import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';

export const listeTransmissionsEquipe = createServerFn({method:'GET'})
 .middleware([requireSupabaseAuth])
 .handler(async ({context}) => {
  const q = await context.supabase.from('partenaire_transmissions').select('id,nature,nom,commentaire,rendezvous_id,statut,mode_integration,reponse,created_at,partenaires(nom),rendezvous(client_nom)').eq('interne_partenaire',false).order('created_at',{ascending:false}).limit(200);
  if(q.error) throw new Error('Lecture des transmissions impossible.'); return q.data ?? [];
 });
export const lienTransmissionEquipe = createServerFn({method:'GET'})
 .middleware([requireSupabaseAuth])
 .inputValidator((raw:unknown)=>z.object({id:z.string().uuid()}).parse(raw))
 .handler(async ({data,context})=>{
  const q=await context.supabase.from('partenaire_transmissions').select('path,nom').eq('id',data.id).eq('interne_partenaire',false).single();
  if(q.error) throw new Error('Document non accessible.');
  const link=await context.supabase.storage.from('documents').createSignedUrl(q.data.path,60,{download:q.data.nom});
  if(link.error) throw new Error('Téléchargement impossible.'); return link.data.signedUrl;
 });
export const traiterTransmissionEquipe = createServerFn({method:'POST'})
 .middleware([requireSupabaseAuth])
 .inputValidator((raw:unknown)=>z.object({id:z.string().uuid(),statut:z.enum(['traite','refuse']),reponse:z.string().trim().min(3).max(2000)}).parse(raw))
 .handler(async ({data,context})=>{
  const q=await context.supabase.from('partenaire_transmissions').update({statut:data.statut,reponse:data.reponse,traite_at:new Date().toISOString(),traite_par:context.userId}).eq('id',data.id).eq('interne_partenaire',false).eq('statut','en_attente').select('id').maybeSingle();
  if(q.error || !q.data) throw new Error('Cette transmission a déjà été traitée ou n’est pas accessible.'); return {ok:true};
 });
