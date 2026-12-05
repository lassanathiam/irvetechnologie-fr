import type { SupabaseClient } from '@supabase/supabase-js';
import { documentPartenaireAutorise } from './partenaire-documents';
import { nomDonneur } from './etape-chantier';
import { avecNomsChantiers } from './attachement-noms.server';

/** Documents commerciaux déjà envoyés et liés à l'identité facturable du partenaire. */
export async function documentsDuPartenaire(db: SupabaseClient, p: { id: string; nom: string; raison_sociale?: string | null; owner_user_id: string | null }) {
 const identites = new Set([p.nom,p.raison_sociale].filter(Boolean).map(n => nomDonneur(n)).filter(Boolean));
 const donneurs = await db.from('donneurs_ordre').select('nom, raison_sociale');
 if (donneurs.error) throw new Error('Lecture des clients impossible.');
 for (const d of donneurs.data ?? []) if (identites.has(nomDonneur(d.nom)) || identites.has(nomDonneur(d.raison_sociale))) {
  for (const valeur of [d.nom,d.raison_sociale]) { const cle=nomDonneur(valeur); if(cle) identites.add(cle); }
 }
 identites.delete('');
 let auteur = p.owner_user_id;
 if (!auteur) {
  const liens = await db.from('rendezvous').select('user_id').eq('partenaire_id',p.id).limit(2000);
  if (liens.error) throw new Error('Lecture des dossiers impossible.');
  const auteurs = [...new Set((liens.data ?? []).map(r=>r.user_id).filter((id): id is string => Boolean(id)))];
  if (auteurs.length===1) auteur=auteurs[0] ?? null;
 }
 if (!auteur) return [];
 const q = await db.from('attachements_travaux').select('id,numero,objet,rendezvous_id,client_nom,statut,total_ht,date_emission,public_token,validation_requise,accepted_at,signataire_nom,bon_commande,created_by,sent_at,demande_correction,correction_demandee_at,facture_id,depose_at,envoye_facturation_at,paye_at').eq('created_by',auteur).not('sent_at','is',null).neq('statut','annule').order('date_emission',{ascending:false}).limit(2000);
 if (q.error) throw new Error('Lecture des attachements impossible.');
 const autorises = (q.data ?? []).filter(a => documentPartenaireAutorise(a,identites,auteur));
 if (!autorises.length) return [];
 // Lire uniquement les factures liées aux attachements déjà autorisés pour ce partenaire.
 const ids = [...new Set(autorises.map(a=>a.facture_id).filter((id): id is string=>Boolean(id)))];
 const factures = new Map<string, {numero:string;statut:string;depose_at:string|null;paid_at:string|null;date_echeance:string|null}>();
 for(let i=0;i<ids.length;i+=200) {
  const f=await db.from('factures').select('id,numero,statut,depose_at,paid_at,date_echeance').in('id',ids.slice(i,i+200));
  if(f.error) throw new Error('Lecture du suivi des factures impossible.');
  for(const {id,...suivi} of f.data??[]) factures.set(id,suivi);
 }
 return avecNomsChantiers(db, autorises.map(a=>({...a,facture:factures.get(a.facture_id??'')??null})));
}
