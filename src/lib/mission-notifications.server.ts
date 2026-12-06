import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

/** Le filtre sur l'affectation actuelle s'applique aussi aux événements anciens. */
export async function lireNotificationsMission(db: SupabaseClient<Database>, technicienId: string) {
  const {data,error} = await db.from('mission_notifications')
    .select('id,rendezvous_id,type,titre,message,created_at,lu_at,rendezvous!inner(mission_technicien_id,archive)')
    .eq('technicien_id',technicienId).eq('rendezvous.mission_technicien_id',technicienId)
    .eq('rendezvous.archive',false).order('created_at',{ascending:false}).limit(200);
  if(error) throw new Error('Historique momentanément indisponible.');
  return (data??[]).map(({rendezvous: _rdv,...n}) => n);
}
export async function marquerNotificationsMission(db: SupabaseClient<Database>, technicienId: string, ids: string[]) {
  const autorisees = await lireNotificationsMission(db,technicienId);
  const selection = autorisees.filter(n => ids.includes(n.id)).map(n => n.id);
  if(!selection.length) return;
  const {error} = await db.from('mission_notifications').update({lu_at:new Date().toISOString()})
    .eq('technicien_id',technicienId).in('id',selection).is('lu_at',null);
  if(error) throw new Error('Impossible de marquer ces notifications comme lues.');
}