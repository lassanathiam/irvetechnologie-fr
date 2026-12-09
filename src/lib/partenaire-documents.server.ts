import type { SupabaseClient } from '@supabase/supabase-js';
import { documentPartenaireAutorise, factureDirectePartenaireAutorisee } from './partenaire-documents';
import { nomDonneur } from './etape-chantier';
import { avecNomsChantiers } from './attachement-noms.server';

type PartenaireFinance = { id: string; nom: string; raison_sociale?: string | null; owner_user_id: string | null };

/** Identités facturables du partenaire et équipe qui gère ses dossiers. */
async function contexteFinance(db: SupabaseClient, p: PartenaireFinance) {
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
 return { identites, auteur };
}

/** Documents commerciaux déjà envoyés et liés à l'identité facturable du partenaire. */
export async function documentsDuPartenaire(db: SupabaseClient, p: PartenaireFinance) {
 const { identites, auteur } = await contexteFinance(db, p);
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

/**
 * Ventes directes du partenaire : factures issues d'un devis accepté sur l'un de ses chantiers, sans attachement.
 * Même forme que les attachements pour suivre les mêmes étapes de paiement ; lecture seule.
 */
export async function facturesDirectesDuPartenaire(db: SupabaseClient, p: PartenaireFinance) {
 const { identites, auteur } = await contexteFinance(db, p);
 if (!auteur) return [];
 const rdv = await db.from('rendezvous').select('id,client_nom').eq('partenaire_id', p.id).limit(2000);
 if (rdv.error) throw new Error('Lecture des dossiers impossible.');
 const noms = new Map((rdv.data ?? []).map(r => [r.id as string, r.client_nom as string]));
 if (!noms.size) return [];
 const devis = await db.from('devis').select('rendezvous_id,facture_id').in('rendezvous_id', [...noms.keys()]).not('facture_id', 'is', null);
 if (devis.error) throw new Error('Lecture des devis impossible.');
 const chantier = new Map((devis.data ?? []).map(d => [d.facture_id as string, d.rendezvous_id as string]));
 if (!chantier.size) return [];
 const f = await db.from('factures').select('id,numero,objet,client_nom,statut,total_ht,date_emission,public_token,bon_commande,created_by,sent_at,attachement_id,depose_at,paid_at,date_echeance').in('id', [...chantier.keys()]);
 if (f.error) throw new Error('Lecture du suivi des factures impossible.');
 return (f.data ?? []).filter(x => factureDirectePartenaireAutorisee(x, identites, auteur)).map(x => {
  const rendezvous_id = chantier.get(x.id) ?? null;
  const client = rendezvous_id ? noms.get(rendezvous_id) : null;
  return {
   id: x.id as string, numero: x.numero as string, objet: x.objet as string | null, rendezvous_id, client_nom: x.client_nom as string,
   statut: 'facture', total_ht: x.total_ht, date_emission: x.date_emission as string, public_token: x.public_token as string,
   validation_requise: false, accepted_at: null, signataire_nom: null, bon_commande: x.bon_commande as string | null, created_by: x.created_by as string | null,
   sent_at: x.sent_at as string | null, demande_correction: null, correction_demandee_at: null, facture_id: x.id as string, depose_at: null,
   envoye_facturation_at: null, paye_at: null,
   facture: { numero: x.numero as string, statut: x.statut as string, depose_at: x.depose_at as string | null, paid_at: x.paid_at as string | null, date_echeance: x.date_echeance as string | null },
   chantiers: client ? [{ client_nom: client }] : [],
   vente_directe: true as const,
  };
 });
}
