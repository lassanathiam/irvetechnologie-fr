import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { documentsDuPartenaire } from './partenaire-documents.server';
import { dossierPartenaireTelechargeable } from './dossier-partenaire';
import { isDossierTermine } from './partenaireDossierBuckets';
import { normaliserStructure } from './rapport-modeles';

type Db = SupabaseClient<Database>;
type Partenaire = {id:string;nom:string;raison_sociale?:string|null;owner_user_id:string|null};
export async function dossierCompletPartenaire(db:Db,p:Partenaire,id:string,mode:string = 'complet') {
 const q=await db.from('rendezvous').select('id,client_nom,adresse,cp_ville,date_debut,demarre_at,termine_at,statut,reseau_client,technicien,nature_dossier,metrage_m,metrage_reel_m,retour_articles,retour_observations,probleme,probleme_note,echec_motif').eq('id',id).eq('partenaire_id',p.id).maybeSingle();
 if(q.error || !q.data || !dossierPartenaireTelechargeable(q.data)) throw new Error('Chantier introuvable, non démarré ou accès refusé.');
 const rdv=q.data;
 const autorises=await documentsDuPartenaire(db,p);
 const attIds=autorises.map(a=>a.id);
 const liens=attIds.length?await db.from('attachement_items').select('attachement_id,rendezvous_id').in('attachement_id',attIds).eq('rendezvous_id',id):{data:[],error:null};
 if(liens.error) throw new Error('Lecture des documents impossible.');
 const utiles=autorises.filter(a=>a.rendezvous_id===id || liens.data?.some(l=>l.attachement_id===a.id));
 const attachements=[];
 for(const a of utiles) {
  const h=await db.from('attachements_travaux').select('id,numero,numero_ticket,numero_affaire,bon_commande,client_nom,client_email,client_telephone,client_adresse,client_cp_ville,objet,notes,date_emission,date_echeance,autoliquidation,total_ht,total_tva,total_ttc').eq('id',a.id).single();
  const l=await db.from('attachement_items').select('libelle,description,quantite,prix_unitaire,tes').eq('attachement_id',a.id).order('ordre');
  if(h.error || l.error) throw new Error('Lecture de l’attachement impossible.');
  attachements.push({doc:{...h.data,chantiers:a.chantiers},items:l.data??[]});
 }
 const factures=[];
 for(const fid of [...new Set(utiles.map(a=>a.facture_id).filter((v):v is string=>Boolean(v)))]) {
  const h=await db.from('factures').select('id,numero,date_emission,date_echeance,client_nom,client_email,client_telephone,client_adresse,client_cp_ville,objet,remise_pct,conditions_paiement,notes,numero_ticket,numero_affaire,bon_commande,autoliquidation,statut').eq('id',fid).eq('created_by',utiles.find(a=>a.facture_id===fid)!.created_by).neq('statut','brouillon').neq('statut','annule').maybeSingle();
  if(h.error) throw new Error('Lecture de la facture impossible.');
  if(!h.data) continue;
  const l=await db.from('facture_items').select('libelle,description,quantite,unite,prix_unitaire,tva').eq('facture_id',fid).order('ordre');
  if(l.error) throw new Error('Lecture de la facture impossible.');
  factures.push({doc:{...h.data,date_limite:h.data.date_echeance},items:l.data??[]});
 }
 if(mode!=='complet') return {rdv,attachements,factures,fichiers:[],pvs:[],cri:null,rapports:[],photosCri:[]};
 const fichiers: {nom:string;url:string;rubrique:string;categorie?:string;legende?:string|null}[]=[];
 const fiches=await db.from('rendezvous_fiches').select('id,nom,path').eq('rendezvous_id',id);
 const photos=await db.from('rendezvous_photos').select('id,path,categorie,legende').eq('rendezvous_id',id).order('created_at');
 if(fiches.error || photos.error) throw new Error('Lecture des pièces impossible.');
 async function signer(bucket:string,path:string,nom:string,rubrique:string,categorie?:string) {
  const r=await db.storage.from(bucket).createSignedUrl(path,600);
  if(r.error || !r.data?.signedUrl) throw new Error('Une pièce ne peut pas être téléchargée. Réessayez.');
  fichiers.push({nom,url:r.data.signedUrl,rubrique,...(categorie?{categorie}:{})});
  return r.data.signedUrl;
 }
 for(const f of fiches.data??[]) await signer('documents',f.path,f.nom,'Fiches_techniques');
 for(const a of utiles) {
  const commandes=await db.from('commandes_importees').select('id,nom,original_path,signe_path').eq('saisie->>attId',a.id).eq('created_by',a.created_by);
  if(commandes.error) throw new Error('Lecture de la commande impossible.');
  for(const c of commandes.data??[]) await signer('documents',c.signe_path||c.original_path,c.nom,'Bons_de_commande');
 }
 const urlsPhotos=new Map<string,string>();
 for(const f of photos.data??[]) { if(urlsPhotos.has(f.path))continue;urlsPhotos.set(f.path,await signer('chantier-photos',f.path,`${f.categorie}-${f.id}.${f.path.split('.').pop()||'jpg'}`,'Photos',f.categorie)); }
 const commentairesPhotos=(photos.data??[]).map(f=>({categorie:f.categorie,legende:f.legende}));
 const pvQ=await db.from('rapport_remplis').select('id,modele_id,valeurs,signature_client,signature_technicien,signataire_nom,technicien,signed_at').eq('rendezvous_id',id);
 const criQ=await db.from('cri_total').select('valeurs,signature_client,signature_technicien').eq('rendezvous_id',id).maybeSingle();
 const rapportsQ=await db.from('rapports').select('*').eq('rendezvous_id',id);
 if(pvQ.error || criQ.error || rapportsQ.error) throw new Error('Lecture des rapports impossible.');
 const pvs=[];
 for(const pv of pvQ.data??[]) {
  const m=await db.from('rapport_modeles').select('nom,donneur_ordre,logo_data,structure').eq('id',pv.modele_id).maybeSingle();
  if(m.error || !m.data) throw new Error('Modèle du PV enregistré introuvable.');
  pvs.push({...pv,modele:{...m.data,structure:normaliserStructure(m.data.structure)}});
 }
 const rapports=[];
 for(const r of rapportsQ.data??[]) {
  const photoUrls:{path:string;url:string}[]=[];
  for(const v of Array.isArray(r.photos)?r.photos:[]) {
   if(!v || typeof v!=='object' || Array.isArray(v) || typeof v['path']!=='string')continue;
   const path=v['path']; const url=await db.storage.from('rapport-photos').createSignedUrl(path,600);
   if(url.error || !url.data) throw new Error('Photo du rapport indisponible.');
   photoUrls.push({path,url:url.data.signedUrl});
   fichiers.push({nom:path.split('/').pop()||'photo.jpg',url:url.data.signedUrl,rubrique:'Photos_rapport'});
  }
  rapports.push({rapport:{...r,public_token:'',user_id:''},photoUrls});
 }
 const photosCri=(photos.data??[]).map(p=>({categorie:p.categorie,url:urlsPhotos.get(p.path)??''})).filter(p=>p.url);
 return {rdv,attachements,factures,fichiers,pvs,cri:criQ.data??null,rapports,photosCri,commentairesPhotos};
}
/**
 * Photos de chantier consultables à l'écran, liens d'affichage temporaires.
 * Chantier démarré ou terminé : toutes les photos. Avant le démarrage : seulement celles que le partenaire a déposées (étude, cheminement).
 */
export async function photosConsultablesPartenaire(db:Db,p:Partenaire,id:string) {
 const q=await db.from('rendezvous').select('id,date_debut,demarre_at,termine_at,statut,probleme').eq('id',id).eq('partenaire_id',p.id).maybeSingle();
 if(q.error || !q.data || q.data.statut==='annule') throw new Error('Chantier introuvable ou accès refusé.');
 let req=db.from('rendezvous_photos').select('id,path,categorie,legende,source,created_at').eq('rendezvous_id',id);
 if(!dossierPartenaireTelechargeable(q.data)) req=req.eq('source','partenaire');
 const photos=await req.order('created_at').limit(400);
 if(photos.error) throw new Error('Lecture des photos impossible.');
 const lignes=photos.data??[];
 if(!lignes.length) return [];
 const liens=await db.storage.from('chantier-photos').createSignedUrls(lignes.map(l=>l.path),3600);
 if(liens.error) throw new Error('Affichage des photos impossible. Réessayez.');
 const urls=new Map((liens.data??[]).filter(l=>l.signedUrl && l.path).map(l=>[l.path as string,l.signedUrl]));
 const ouvert=!isDossierTermine(q.data);
 return lignes.flatMap(l=>{const url=urls.get(l.path);return url?[{id:l.id,categorie:l.categorie,legende:l.legende,url,supprimable:ouvert && l.source==='partenaire'}]:[];});
}

/** Le partenaire retire une pièce qu'il a lui-même déposée (photo d'étude ou fiche), tant que le chantier n'est pas terminé. */
export async function retirerPieceDeposee(db:Db,p:Partenaire,nature:'photo'|'fiche',id:string) {
 const piece=nature==='photo'
  ? await db.from('rendezvous_photos').select('id,path,rendezvous_id,source').eq('id',id).maybeSingle()
  : await db.from('rendezvous_fiches').select('id,path,rendezvous_id,nom').eq('id',id).maybeSingle();
 if(piece.error || !piece.data) throw new Error('Pièce introuvable.');
 const rdv=await db.from('rendezvous').select('id,client_nom,statut,termine_at,interne_partenaire').eq('id',piece.data.rendezvous_id).eq('partenaire_id',p.id).maybeSingle();
 if(rdv.error || !rdv.data) throw new Error('Pièce introuvable.');
 if(isDossierTermine(rdv.data)) throw new Error('Chantier terminé : cette pièce ne peut plus être retirée. Contactez IRVE Technologie.');
 const refus='Seules les pièces que vous avez déposées peuvent être retirées.';
 if(nature==='photo') {
  if(!('source' in piece.data) || piece.data.source!=='partenaire') throw new Error(refus);
  const del=await db.from('rendezvous_photos').delete().eq('id',id);
  if(del.error) throw new Error('Suppression impossible. Réessayez.');
  const reste=await db.from('rendezvous_photos').select('id',{count:'exact',head:true}).eq('path',piece.data.path);
  if(!reste.error && !reste.count) await db.storage.from('chantier-photos').remove([piece.data.path]);
 } else {
  const depot=await db.from('partenaire_transmissions').select('id').eq('id',id).eq('partenaire_id',p.id).maybeSingle();
  if(depot.error || !depot.data) throw new Error(refus);
  const del=await db.from('rendezvous_fiches').delete().eq('id',id);
  if(del.error) throw new Error('Suppression impossible. Réessayez.');
  await db.from('partenaire_transmissions').delete().eq('id',id).eq('partenaire_id',p.id);
  await db.storage.from('documents').remove([piece.data.path]);
 }
 return {client:rdv.data.client_nom,interne:rdv.data.interne_partenaire,rendezvous_id:rdv.data.id,nom:'nom' in piece.data?piece.data.nom:'photo'};
}
