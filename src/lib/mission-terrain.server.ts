import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { missionAffectee, missionModifiable, positionMissionVisible } from './mission-terrain';
import { choisirModelePv } from './rapport-modeles';
import { equipeClientPv } from './lien-pv';
export const MISSION_SELECT = 'id,partenaire_id,titre,client_nom,client_email,client_telephone,adresse,cp_ville,date_debut,creneau_fin,duree_min,type,nature_dossier,designation,notes,lat,lng,statut,demarre_at,termine_at,travail_repris_at,temps_travail_secondes,temps_suivi_depuis,probleme,probleme_note,tournee_id,tournee_ordre,technicien,partenaire,reseau_client,materiel_fourni,checklist_materiel,puissance_borne,phase_installation,type_pose,metrage_m,metrage_inclus_m,metrage_reel_m,retour_observations,retour_delestage,retour_repartiteur,maintenance_type,retour_articles,materiel_statut,mission_technicien_id,archive,interne_partenaire,updated_at';
export async function hashSecret(secret: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
export async function hashCode(pin: string, salt: string = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100_000},key,256);
  return `${salt}$${Array.from(new Uint8Array(bits),(b)=>b.toString(16).padStart(2,'0')).join('')}`;
}
export async function codeValide(pin: string, stored: string) {
  const salt = stored.split('$')[0];
  if (!salt) return false;
  const hash = await hashCode(pin, salt);
  if (hash.length !== stored.length) return false;
  let difference = 0;
  for (let i=0;i<hash.length;i++) difference |= hash.charCodeAt(i)^stored.charCodeAt(i);
  return difference === 0;
}
export async function accesMission(data: {token:string;session:string}) {
  const {data:tech,error} = await supabaseAdmin.from('mission_techniciens').select('id,nom,telephone,actif,pin_hash,base_adresse,base_lat,base_lng,partenaire_id').eq('token',data.token).maybeSingle();
  if(error || !tech?.actif || !tech.pin_hash) throw new Error('Accès terrain indisponible ou révoqué.');
  const {data:session} = await supabaseAdmin.from('mission_sessions').select('id').eq('technicien_id',tech.id).eq('secret_hash',await hashSecret(data.session)).gt('expires_at',new Date().toISOString()).maybeSingle();
  if(!session) throw new Error('Votre session a expiré. Saisissez votre code personnel.');
  return {tech,db:supabaseAdmin};
}
export async function dossierMission(data: {token:string;session:string;id:string}, modification=false) {
  const {tech,db}=await accesMission(data);
  const {data:rdv,error}=await db.from('rendezvous').select(MISSION_SELECT).eq('id',data.id).eq('mission_technicien_id',tech.id).eq('archive',false).maybeSingle();
  if(error || !rdv || !missionAffectee(rdv.mission_technicien_id,tech.id,rdv.archive)) throw new Error('Chantier non affecté à votre accès.');
  if(modification && !missionModifiable(rdv.statut,rdv.termine_at)) throw new Error('Ce chantier est déjà terminé ou annulé.');
  return {tech,db,rdv};
}
export async function pvMission(data: {token:string;session:string;id:string;modele_id?:string}) {
  const {tech,db,rdv}=await dossierMission(data);
  const {data:rows,error}=await db.from('rapport_remplis').select('id,public_token,modele_id,valeurs,signature_client,signature_technicien,signataire_nom,technicien,signed_at').eq('rendezvous_id',rdv.id).order('created_at',{ascending:false}).limit(1);
  if(error) throw new Error('Lecture du PV impossible.');
  const rempli=rows?.[0]??null;
  const {data:modeles}=await db.from('rapport_modeles').select('id,nom,donneur_ordre,logo_data,structure,reseaux,actif').eq('actif',true).eq('usage_unique',false);
  let existant=(rempli && modeles?.find(m=>m.id===rempli.modele_id)) || null;
  if(rempli && !existant) {
    const {data:m}=await db.from('rapport_modeles').select('id,nom,donneur_ordre,logo_data,structure,reseaux,actif').eq('id',rempli.modele_id).maybeSingle();
    existant=m;
  }
  if(data.modele_id && rempli && (rempli.signature_client || rempli.signature_technicien) && data.modele_id!==rempli.modele_id) throw new Error('Le PV déjà signé conserve son modèle.');
  const modele=choisirModelePv(modeles??[],rdv.reseau_client,existant,data.modele_id);
  if(data.modele_id && modele?.id!==data.modele_id) throw new Error('Ce modèle ne correspond pas au PV de ce chantier.');
  let equipe_client = equipeClientPv(rdv.partenaire);
  if (rdv.partenaire_id) {
    const {data:partenaire,error:partenaireError}=await db.from('partenaires').select('nom').eq('id',rdv.partenaire_id).maybeSingle();
    if(partenaireError) throw new Error('Lecture du donneur d’ordre impossible.');
    equipe_client = equipeClientPv(partenaire?.nom || rdv.partenaire);
  }
  return {tech,db,rdv,modele,modeles:modeles??[],rempli,equipe_client};
}
export async function positionsCollegues(data:{token:string;session:string;tournee_id:string}) {
  const {tech,db}=await accesMission(data);
  const {data:membre}=await db.from('mission_tournee_membres').select('technicien_id').eq('tournee_id',data.tournee_id).eq('technicien_id',tech.id).maybeSingle();
  const {data:mission}=await db.from('rendezvous').select('id').eq('tournee_id',data.tournee_id).eq('mission_technicien_id',tech.id).eq('archive',false).is('termine_at',null).not('statut','in','(termine,realise,annule)').limit(1);
  if(!membre || !mission?.length) throw new Error('Vous ne participez pas à cette tournée active.');
  const {data:membres}=await db.from('mission_tournee_membres').select('technicien_id').eq('tournee_id',data.tournee_id);
  const ids=(membres??[]).map(m=>m.technicien_id).filter(id=>id!==tech.id);
  if(!ids.length) return {tech,db,collegues:[]};
  const [ps,ts]=await Promise.all([db.from('mission_positions').select('technicien_id,lat,lng,updated_at').eq('tournee_id',data.tournee_id).in('technicien_id',ids),db.from('mission_techniciens').select('id,nom,actif').in('id',ids)]);
  if(ps.error || ts.error) throw new Error('Positions indisponibles.');
  const collegues=(ps.data??[]).flatMap(pos=>{
    const t=ts.data?.find(t=>t.id===pos.technicien_id);
    return t && positionMissionVisible(true,t.actif,pos.updated_at) ? [{...pos,nom:t.nom}] : [];
  });
  return {tech,db,collegues};
}
