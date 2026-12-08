import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { patchAnnulationValidation } from './validation-chantier';

/** Caller must already be authenticated; an optional assignee restricts portal writes. */
export async function annulerValidation(db: SupabaseClient<Database>, id: string, technicienId?: string) {
  let lecture = db.from('rendezvous').select('id,statut,termine_at,chantier_valide,statut_facturation,paye_at,updated_at').eq('id', id);
  if (technicienId) lecture = lecture.eq('mission_technicien_id', technicienId).eq('archive', false);
  const { data: rdv, error } = await lecture.maybeSingle();
  if (error || !rdv) throw new Error('Chantier inaccessible.');
  const patch = patchAnnulationValidation(rdv);
  const lignes = await db.from('attachement_items').select('attachement_id').eq('rendezvous_id', id);
  if (lignes.error) throw new Error('Vérification de la facturation impossible.');
  const directs = await db.from('attachements_travaux').select('id,facture_id,statut').eq('rendezvous_id', id);
  if (directs.error) throw new Error('Vérification de la facturation impossible.');
  const ids = [...new Set((lignes.data ?? []).map(l => l.attachement_id))];
  const lies = ids.length ? await db.from('attachements_travaux').select('id,facture_id,statut').in('id', ids) : { data: [], error: null };
  if (lies.error) throw new Error('Vérification de la facturation impossible.');
  if ([...(directs.data ?? []), ...(lies.data ?? [])].some(a => a.facture_id || ['facture', 'paye'].includes(a.statut))) {
    throw new Error('Un attachement déjà facturé est lié à ce chantier : sa validation ne peut pas être annulée.');
  }
  let ecriture = db.from('rendezvous').update(patch).eq('id', id).eq('updated_at', rdv.updated_at).eq('statut_facturation', rdv.statut_facturation).is('paye_at', null);
  if (technicienId) ecriture = ecriture.eq('mission_technicien_id', technicienId).eq('archive', false);
  const { data: saved, error: writeError } = await ecriture.select('id').maybeSingle();
  if (writeError || !saved) throw new Error('Le chantier a changé. Actualisez avant de réessayer.');
  return { ok: true };
}
