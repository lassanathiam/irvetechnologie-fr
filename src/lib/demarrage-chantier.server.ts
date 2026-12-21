import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { peutAnnulerDemarrage } from './demarrage-chantier';

export async function annulerDemarrage(db: SupabaseClient<Database>, id: string, technicienId?: string) {
  let lecture = db.from('rendezvous').select('id,statut,demarre_at,termine_at,temps_travail_secondes,probleme').eq('id', id);
  if (technicienId) lecture = lecture.eq('mission_technicien_id', technicienId);
  const { data: r, error } = await lecture.maybeSingle();
  if (error || !r) throw new Error('Chantier inaccessible.');
  if (!peutAnnulerDemarrage(r)) throw new Error('Seul un premier démarrage par erreur peut être annulé. Pour des travaux déjà réalisés, utilisez la pause.');
  let ecriture = db.from('rendezvous').update({ demarre_at: null, statut: 'confirme', demarrage_tardif_motif: null })
    .eq('id', id).eq('statut', r.statut).eq('demarre_at', r.demarre_at!).is('termine_at', null);
  ecriture = r.temps_travail_secondes == null ? ecriture.is('temps_travail_secondes', null) : ecriture.eq('temps_travail_secondes', r.temps_travail_secondes);
  ecriture = r.probleme == null ? ecriture.is('probleme', null) : ecriture.eq('probleme', r.probleme);
  if (technicienId) ecriture = ecriture.eq('mission_technicien_id', technicienId);
  const { data: saved, error: writeError } = await ecriture.select('id').maybeSingle();
  if (writeError || !saved) throw new Error('Le chantier a changé. Actualisez avant de réessayer.');
  return { ok: true };
}