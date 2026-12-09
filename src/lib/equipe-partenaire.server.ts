import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { affectationPartenairePossible, technicienDuPartenaire } from './equipe-partenaire';

type Db = typeof supabaseAdmin;

/** Techniciens invités par ce partenaire et ses chantiers internes ouverts ; rien des autres partenaires ni de l'entreprise. */
export async function equipeDuPartenaire(db: Db, partenaireId: string) {
  const [ts, rs] = await Promise.all([
    db.from('mission_techniciens').select('id,nom,telephone,token,actif,pin_hash,created_at').eq('partenaire_id', partenaireId).order('nom'),
    db.from('rendezvous').select('id,client_nom,adresse,cp_ville,date_debut,date_a_confirmer,statut,designation,mission_technicien_id,termine_at').eq('partenaire_id', partenaireId).eq('interne_partenaire', true).eq('archive', false).neq('statut', 'annule').order('date_debut').limit(500),
  ]);
  if (ts.error || rs.error) throw new Error('Lecture de votre équipe impossible.');
  const chantiers = rs.data ?? [];
  return {
    techniciens: (ts.data ?? []).map(({ pin_hash, ...t }) => ({ ...t, code_defini: Boolean(pin_hash), chantiers: chantiers.filter(c => c.mission_technicien_id === t.id && !c.termine_at).length })),
    chantiers,
  };
}

export async function inviterTechnicienPartenaire(db: Db, partenaireId: string, saisie: { nom: string; telephone: string | null }) {
  const { count } = await db.from('mission_techniciens').select('id', { count: 'exact', head: true }).eq('partenaire_id', partenaireId);
  if ((count ?? 0) >= 50) throw new Error('Nombre maximal de techniciens atteint.');
  const { error } = await db.from('mission_techniciens').insert({ ...saisie, partenaire_id: partenaireId });
  if (error) throw new Error('Invitation impossible.');
}

export async function accesTechnicienPartenaire(db: Db, partenaireId: string, id: string, action: 'revoquer' | 'reactiver' | 'nouveau_lien' | 'supprimer') {
  const { data: tech } = await db.from('mission_techniciens').select('id,partenaire_id').eq('id', id).maybeSingle();
  if (!tech || !technicienDuPartenaire(tech, partenaireId)) throw new Error('Technicien introuvable dans votre équipe.');
  if (action === 'supprimer') {
    const { count } = await db.from('rendezvous').select('id', { count: 'exact', head: true }).eq('mission_technicien_id', id);
    if ((count ?? 0) > 0) throw new Error(`Suppression impossible : ${count} chantier(s) lui sont rattachés. Retirez son accès pour garder l'historique.`);
    const { error } = await db.from('mission_techniciens').delete().eq('id', id).eq('partenaire_id', partenaireId);
    if (error) throw new Error('Suppression impossible.');
    return;
  }
  const patch = action === 'nouveau_lien' ? { token: crypto.randomUUID(), pin_hash: null, tentatives: 0, bloque_jusque: null, actif: true } : { actif: action === 'reactiver' };
  const { error } = await db.from('mission_techniciens').update(patch).eq('id', id).eq('partenaire_id', partenaireId);
  if (error) throw new Error("Modification de l'accès impossible.");
  if (action !== 'reactiver') await db.from('mission_sessions').delete().eq('technicien_id', id);
}

export async function affecterChantierPartenaire(db: Db, partenaireId: string, rdvId: string, technicienId: string | null) {
  const { data: rdv } = await db.from('rendezvous').select('id,interne_partenaire,partenaire_id,statut,termine_at,archive,tournee_id,mission_technicien_id,updated_at').eq('id', rdvId).maybeSingle();
  if (!rdv || !affectationPartenairePossible(rdv, partenaireId)) throw new Error("Seuls vos chantiers internes encore ouverts peuvent être affectés à votre équipe.");
  let tech: { id: string; nom: string } | null = null;
  if (technicienId) {
    const { data } = await db.from('mission_techniciens').select('id,nom,partenaire_id,actif').eq('id', technicienId).maybeSingle();
    if (!data || !data.actif || !technicienDuPartenaire(data, partenaireId)) throw new Error('Technicien introuvable ou accès retiré.');
    tech = { id: data.id, nom: data.nom };
  }
  const tour = rdv.tournee_id ?? crypto.randomUUID();
  if (tech) {
    const { error } = await db.from('mission_tournee_membres').upsert({ tournee_id: tour, technicien_id: tech.id });
    if (error) throw new Error('Affectation impossible.');
  }
  const { data: saved, error } = await db.from('rendezvous').update({ mission_technicien_id: tech?.id ?? null, technicien: tech?.nom ?? null, ...(tech ? { tournee_id: tour } : {}) }).eq('id', rdv.id).eq('partenaire_id', partenaireId).eq('interne_partenaire', true).eq('updated_at', rdv.updated_at).select('id').maybeSingle();
  if (error || !saved) throw new Error('Le chantier a changé. Actualisez puis réessayez.');
  if (rdv.mission_technicien_id && rdv.mission_technicien_id !== tech?.id) await db.from('mission_positions').delete().eq('technicien_id', rdv.mission_technicien_id);
}
