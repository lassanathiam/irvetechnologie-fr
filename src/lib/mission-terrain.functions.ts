import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { fusionnerSignatures } from './signatures-pv';
import { verifierPhotoPv } from './photo-pv';
import { verifierPhotosChantier } from './validation-chantier';
import { RETOUR_CATEGORIES_LABELS } from './planning.functions';
import type { Json } from '@/integrations/supabase/types';
import { baseMission } from './base-mission';
import { saisieDossierMission } from './mission-dossier';
import { identiteAffectationMission } from './mission-terrain';
import { motifReplanificationMission, patchReplanificationMission } from './replanification-mission';
const acces=z.object({token:z.string().uuid(),session:z.string().min(64).max(128)});
const dossier=acces.extend({id:z.string().uuid()});
const tournee=acces.extend({tournee_id:z.string().uuid()});
export const gestionTechniciens = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) throw new Error('Accès réservé aux responsables.');
  const [ts,rs]=await Promise.all([
    context.supabase.from('mission_techniciens').select('id,nom,telephone,token,actif,base_adresse,base_lat,base_lng').is('partenaire_id',null).order('nom'),
    (async () => {
      const page = (offset: number) => context.supabase.from('rendezvous').select('id,client_nom,adresse,cp_ville,date_debut,statut,demarre_at,termine_at,date_a_confirmer,probleme,tournee_id,tournee_ordre,mission_technicien_id,technicien,lat,lng,partenaire,reseau_client,nature_dossier,type').eq('archive',false).eq('interne_partenaire',false).neq('statut','annule').order('date_debut').order('id').range(offset, offset + 999);
      const premier = await page(0);
      if (premier.error) return premier;
      const lignes = [...(premier.data ?? [])];
      let derniere = premier.data ?? [];
      while (derniere.length > 0) {
        const suite = await page(lignes.length);
        if (suite.error) return suite;
        derniere = suite.data ?? [];
        lignes.push(...derniere);
      }
      return { data: lignes, error: null };
    })()
  ]);
  if(ts.error||rs.error) throw new Error('Chargement des affectations impossible.');
  return {techniciens:ts.data??[],rdvs:rs.data??[]};
});
export const basesTechniciens = createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) return [];
  const {data,error}=await context.supabase.from('mission_techniciens').select('id,nom,base_adresse,base_lat,base_lng').eq('actif',true).is('partenaire_id',null).order('nom');
  if(error) return [];
  return data??[];
});
export const inviterTechnicien = createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((raw:unknown)=>z.object({nom:z.string().trim().min(2).max(160),telephone:z.string().trim().max(40).nullable()}).parse(raw)).handler(async({data,context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) throw new Error('Accès réservé aux responsables.');
  const {data:tech,error}=await context.supabase.from('mission_techniciens').insert(data).select('id,nom,token').single();
  if(error) throw new Error('Invitation impossible.');
  return tech;
});
export const revoquerTechnicien=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((raw:unknown)=>z.object({id:z.string().uuid(),nouveau_lien:z.boolean().default(false)}).parse(raw)).handler(async({data,context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) throw new Error('Accès réservé aux responsables.');
  const patch=data.nouveau_lien ? {token:crypto.randomUUID(),pin_hash:null,tentatives:0,bloque_jusque:null,actif:true}:{actif:false};
  const {error}=await context.supabase.from('mission_techniciens').update(patch).eq('id',data.id);
  if(error) throw new Error('Modification de l’accès impossible.');
  return {ok:true};
});
/** Suppression définitive d'un technicien : refusée tant qu'un chantier, même terminé, lui est rattaché (l'historique reste intact). */
export const supprimerTechnicien=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((raw:unknown)=>z.object({id:z.string().uuid()}).parse(raw)).handler(async({data,context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) throw new Error('Accès réservé aux responsables.');
  const {count,error:lecture}=await context.supabase.from('rendezvous').select('id',{count:'exact',head:true}).eq('mission_technicien_id',data.id);
  if(lecture) throw new Error('Vérification des chantiers impossible.');
  if((count??0)>0) throw new Error(`Suppression impossible : ${count} chantier(s) lui sont encore rattachés. Révoquez son accès pour conserver l’historique.`);
  const {error}=await context.supabase.from('mission_techniciens').delete().eq('id',data.id);
  if(error) throw new Error('Suppression impossible.');
  return {ok:true};
});
export const affecterMission=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((raw:unknown)=>z.object({id:z.string().uuid(),technicien_id:z.string().uuid().nullable(),tournee_id:z.string().uuid().nullable().default(null),ordre:z.number().int().min(1).max(10000).default(1)}).parse(raw)).handler(async({data,context})=>{
  const {data:staff}=await context.supabase.rpc('is_staff');
  if(!staff) throw new Error('Accès réservé aux responsables.');
  const {data:tech}=data.technicien_id ? await context.supabase.from('mission_techniciens').select('id,nom').eq('id',data.technicien_id).eq('actif',true).is('partenaire_id',null).maybeSingle():{data:null};
  if(data.technicien_id&&!tech) throw new Error('Technicien inactif ou introuvable.');
  const {data:rdv,error:read}=await context.supabase.from('rendezvous').select('id,tournee_id,mission_technicien_id,statut,termine_at,updated_at').eq('id',data.id).eq('archive',false).single();
  if(read||!rdv||rdv.termine_at||['termine','realise','annule'].includes(rdv.statut)) throw new Error('Ce chantier est déjà terminé : il ne peut plus être envoyé à un technicien. Reprogrammez-le d’abord s’il faut y retourner.');
  const tour=data.tournee_id??rdv.tournee_id??crypto.randomUUID();
  // Inscription explicite : aucun nom/proximité ne donne accès aux positions.
  if(tech) {
    const {error}=await context.supabase.from('mission_tournee_membres').upsert({tournee_id:tour,technicien_id:tech.id});
    if(error) throw new Error('Inscription à la tournée impossible.');
  }
  const {data:saved,error}=await context.supabase.from('rendezvous').update({...identiteAffectationMission(tech),...(tech?{tournee_id:tour,tournee_ordre:data.ordre}:{})}).eq('id',rdv.id).eq('updated_at',rdv.updated_at).select('id').maybeSingle();
  if(error||!saved) throw new Error('Le chantier a changé. Rechargez les affectations.');
  if(rdv.mission_technicien_id) {
    const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
    await supabaseAdmin.from('mission_positions').delete().eq('technicien_id',rdv.mission_technicien_id);
  }
  return {ok:true,tournee_id:tour};
});
export const etatAccesMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>z.object({token:z.string().uuid()}).parse(raw)).handler(async({data})=>{
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:t}=await supabaseAdmin.from('mission_techniciens').select('nom,actif,pin_hash').eq('token',data.token).maybeSingle();
  if(!t?.actif) throw new Error('Ce lien terrain est indisponible ou révoqué.');
  return {nom:t.nom,code_defini:Boolean(t.pin_hash)};
});
export const ouvrirMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>z.object({token:z.string().uuid(),pin:z.string().regex(/^\d{6}$/, 'Code personnel à six chiffres requis.')}).parse(raw)).handler(async({data})=>{
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const {hashCode,codeValide,hashSecret}=await import('./mission-terrain.server');
  const {data:t}=await db.from('mission_techniciens').select('id,actif,pin_hash,tentatives,bloque_jusque').eq('token',data.token).maybeSingle();
  if(!t?.actif) throw new Error('Accès terrain indisponible.');
  if(t.bloque_jusque&&new Date(t.bloque_jusque).getTime()>Date.now()) throw new Error('Trop de tentatives. Réessayez dans quinze minutes.');
  const essais=t.bloque_jusque?0:t.tentatives;
  // Réserve une tentative avant le calcul du code ; la concurrence échoue sans contourner la limite.
  const {data:reserve,error}=await db.from('mission_techniciens').update({tentatives:essais+1,bloque_jusque:essais>=4?new Date(Date.now()+900_000).toISOString():null}).eq('id',t.id).eq('tentatives',t.tentatives).select('id').maybeSingle();
  if(error||!reserve) throw new Error('Une connexion est en cours. Réessayez.');
  if(t.pin_hash) {
    if(!await codeValide(data.pin,t.pin_hash)) throw new Error('Code incorrect.');
  } else {
    if(/^(\d)\1{5}$/.test(data.pin)||data.pin==='123456') throw new Error('Choisissez un code moins facile à deviner.');
    const {data:created}=await db.from('mission_techniciens').update({pin_hash:await hashCode(data.pin)}).eq('id',t.id).is('pin_hash',null).eq('token',data.token).eq('actif',true).select('id').maybeSingle();
    if(!created) throw new Error('Un code vient d’être défini. Rechargez la page.');
  }
  const {data:current}=await db.from('mission_techniciens').select('id').eq('id',t.id).eq('token',data.token).eq('actif',true).maybeSingle();
  if(!current) throw new Error('Accès révoqué.');
  await db.from('mission_techniciens').update({tentatives:0,bloque_jusque:null}).eq('id',t.id);
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const session=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  const {error:e}=await db.from('mission_sessions').insert({technicien_id:t.id,secret_hash:await hashSecret(session)});
  if(e) throw new Error('Ouverture de session impossible.');
  return {session};
});
export const lireMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>acces.parse(raw)).handler(async({data})=>{
  const {accesMission,MISSION_SELECT}=await import('./mission-terrain.server');
  const {tech,db}=await accesMission(data);
  const {data:rs,error}=await db.from('rendezvous').select(MISSION_SELECT).eq('mission_technicien_id',tech.id).eq('archive',false).neq('statut','annule').or('date_a_confirmer.is.null,date_a_confirmer.eq.false,demarre_at.not.is.null,termine_at.not.is.null').order('date_debut').order('tournee_ordre').limit(1000);
  // Un chantier à planifier (date non fixée, non commencé) n'est pas une intervention : même règle que sansDateFixee.
  if(error) throw new Error('Lecture des missions impossible.');
  // Le scan des bornes n'est proposé que pour les donneurs d'ordre qui l'ont activé (ICR), jamais ailleurs.
  const {partenairesAvecBornes}=await import('./materiel-client.server');
  const avecBornes=await partenairesAvecBornes(db);
  return {nom:tech.nom,telephone:tech.telephone,base:baseMission(tech),missions:(rs??[]).map(r=>({...r,suivi_bornes:Boolean(r.partenaire_id&&avecBornes.has(r.partenaire_id))}))};
});
export const notificationsMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>acces.parse(raw)).handler(async({data})=>{
  const {accesMission}=await import('./mission-terrain.server');
  const {lireNotificationsMission}=await import('./mission-notifications.server');
  const {tech,db}=await accesMission(data);
  return lireNotificationsMission(db,tech.id);
});
/** Rattache le téléphone du technicien à son accès pour le faire sonner ; un téléphone ne suit qu'un seul technicien. */
export const enregistrerPushMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>acces.extend({endpoint:z.string().url().startsWith('https://').max(1000),p256dh:z.string().min(10).max(200),auth:z.string().min(4).max(100),appareil:z.string().max(120).optional()}).parse(raw)).handler(async({data})=>{
  const {accesMission}=await import('./mission-terrain.server');
  const {tech,db}=await accesMission(data);
  const {error}=await db.from('mission_push_subscriptions').upsert({technicien_id:tech.id,endpoint:data.endpoint,p256dh:data.p256dh,auth:data.auth,appareil:data.appareil??null},{onConflict:'endpoint'});
  if(error) throw new Error('Activation des notifications impossible.');
  return {ok:true};
});
export const lireNotificationsTechnicien=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>acces.extend({ids:z.array(z.string().uuid()).max(200)}).parse(raw)).handler(async({data})=>{
  const {accesMission}=await import('./mission-terrain.server');
  const {marquerNotificationsMission}=await import('./mission-notifications.server');
  const {tech,db}=await accesMission(data);
  await marquerNotificationsMission(db,tech.id,data.ids);
  return {ok:true};
});
export const enregistrerAdresseMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>acces.extend({adresse:z.string().trim().min(10).max(300)}).parse(raw)).handler(async({data})=>{
  const {accesMission}=await import('./mission-terrain.server');
  const {tech,db}=await accesMission(data);
  // Preserve the existing French address service used by the subcontractor portal.
  let point:{lat:number;lng:number}|null=null;
  try {
    const res=await fetch(`https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(data.adresse)}`,{headers:{accept:'application/json'},signal:AbortSignal.timeout(6000)});
    if(res.ok){
      const json=await res.json() as {features?:Array<{geometry?:{coordinates?:number[]};properties?:{score?:number}}>};
      const feature=json.features?.[0],c=feature?.geometry?.coordinates;
      if(c && typeof c[0]==='number' && typeof c[1]==='number' && Number.isFinite(c[0]) && Number.isFinite(c[1]) && (feature?.properties?.score??0)>=0.4)point={lng:c[0],lat:c[1]};
    }
  } catch { /* No invented position when the address service is unavailable. */ }
  if(!point)throw new Error('Adresse introuvable ou service indisponible. Précisez le numéro, la rue, le code postal et la ville, puis réessayez.');
  const {data:saved,error}=await db.from('mission_techniciens').update({base_adresse:data.adresse,base_lat:point.lat,base_lng:point.lng}).eq('id',tech.id).eq('token',data.token).eq('actif',true).select('id').maybeSingle();
  if(error||!saved)throw new Error('Enregistrement de votre adresse impossible.');
  return {ok:true};
});
export const quitterMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>acces.parse(raw)).handler(async({data})=>{
  const {accesMission,hashSecret}=await import('./mission-terrain.server');
  const {tech,db}=await accesMission(data);
  await db.from('mission_sessions').delete().eq('technicien_id',tech.id).eq('secret_hash',await hashSecret(data.session));
  await db.from('mission_positions').delete().eq('technicien_id',tech.id);
  return {ok:true};
});
export const actionMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({action:z.enum(['commencer','suspendre','cloturer','annuler_demarrage','replanifier','annuler_validation']),motif:motifReplanificationMission.optional(),observations:z.string().trim().max(4000).optional(),metrage:z.number().min(0).max(10000).nullable().optional(),demarre_at:z.string().max(60).optional(),motif_retard:z.string().trim().max(300).optional()}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {tech,db,rdv}=await dossierMission(data,data.action!=='annuler_validation');
  if(data.action==='annuler_validation') {
    const {annulerValidation}=await import('./validation-chantier.server');
    return annulerValidation(db,rdv.id,tech.id);
  }
  if(data.action==='annuler_demarrage') {
    const {annulerDemarrage}=await import('./demarrage-chantier.server');
    return annulerDemarrage(db,rdv.id,tech.id);
  }
  const now=new Date().toISOString();
  if(data.action==='replanifier') {
    const patch=patchReplanificationMission(data.motif??'',now);
    const {data:saved,error}=await db.from('rendezvous').update(patch).eq('id',rdv.id).eq('mission_technicien_id',tech.id).eq('updated_at',rdv.updated_at).is('termine_at',null).select('id').maybeSingle();
    if(error||!saved)throw new Error('Le chantier a changé. Actualisez avant de réessayer.');
    if(!rdv.interne_partenaire) await (await import('./notifications.server')).creerNotification(db,{type:'chantier_non_realise',titre:`Dossier à replanifier — ${tech.nom}`,message:`${rdv.client_nom} · ${patch.echec_motif}`,lien:`/planning?rdv=${rdv.id}`,meta:{rendezvous_id:rdv.id}});
    return {ok:true};
  }
  if(data.action==='cloturer'&&!rdv.demarre_at) throw new Error('Commencez le chantier avant de le clôturer.');
  if(data.action==='suspendre'&&!rdv.demarre_at) throw new Error('Ce chantier n’a pas commencé.');
  if(data.action==='commencer'&&rdv.statut==='en_cours') return {ok:true};
  if(data.demarre_at&&data.action!=='commencer') throw new Error('L’heure d’arrivée ne se règle qu’au démarrage.');
  if(data.demarre_at&&rdv.demarre_at) throw new Error('Une heure d’arrivée est déjà enregistrée sur ce chantier.');
  const debutManuel=data.demarre_at?(await import('./heure-demarrage')).heureDemarrageSaisie(data.demarre_at,Date.now(),rdv.termine_at):null;
  if(data.action==='cloturer') {
    const {data:photos,error}=await db.from('rendezvous_photos').select('categorie,path').eq('rendezvous_id',rdv.id);
    if(error) throw new Error('Vérification des preuves impossible.');
    verifierPhotosChantier(photos??[]);
    verifierPhotoPv(rdv.partenaire,rdv.reseau_client,photos??[],false);
  }
  const observations=data.observations??rdv.retour_observations;
  const patch=data.action==='commencer'?{statut:'en_cours',demarre_at:rdv.demarre_at??debutManuel??now,probleme:false,...(data.motif_retard&&!rdv.demarre_at?{demarrage_tardif_motif:data.motif_retard}:{})}:data.action==='suspendre'?{statut:'en_pause',probleme_note:observations||'Travaux partiellement réalisés',retour_observations:observations}:{statut:'termine',termine_at:now,retour_complete_at:now,chantier_valide:true,chantier_valide_at:now,chantier_valide_par:tech.nom,retour_observations:observations,metrage_reel_m:data.metrage===undefined?rdv.metrage_reel_m:data.metrage};
  // Ne jamais modifier facturation, prix, signatures ou historique depuis le portail.
  const {data:saved,error}=await db.from('rendezvous').update(patch).eq('id',rdv.id).eq('mission_technicien_id',tech.id).is('termine_at',null).select('id').maybeSingle();
  if(error||!saved) throw new Error('Le chantier a changé ou n’est plus affecté à votre accès.');
  if(data.action==='cloturer') {
    await db.from('mission_positions').delete().eq('technicien_id',tech.id);
    // Chantier interne d'un partenaire : ni alerte au bureau ni email de l'entreprise.
    if(rdv.interne_partenaire) return {ok:true};
    await (await import('./notifications.server')).creerNotification(db,{type:'chantier_termine',titre:`Chantier terminé par ${tech.nom}`,message:`${rdv.client_nom} · ${rdv.adresse}`,lien:`/planning?rdv=${rdv.id}`,meta:{rendezvous_id:rdv.id}});
    // Email de fin de chantier envoyé dès la clôture terrain ; un échec d'envoi ne bloque jamais la clôture et ne touche pas à la facturation.
    try {
      const {envoyerFinChantier}=await import('./fin-chantier-email.server');
      const envoyes=await envoyerFinChantier(db,rdv.id);
      if(envoyes.length) await db.from('rendezvous').update({notif_fin_at:now}).eq('id',rdv.id);
    } catch(e) { console.error('Email de fin de chantier non envoyé',e instanceof Error?e.message:e); }
  }
  return {ok:true};
});
export const ressourcesDossierMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>dossier.parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {db,rdv,tech}=await dossierMission(data);
  const {cleBordereau}=await import('./bordereau-donneur');
  // Un bordereau par client ; un client sans bordereau ne reçoit les prix de personne.
  const donneur=cleBordereau(rdv.partenaire)??'aucun';
  const [catalogue,fiches]=await Promise.all([
    db.from('bordereau_prestations').select('id,actif,donneur_ordre,reference,libelle,prix_unitaire,unite,section').eq('actif',true).eq('donneur_ordre',donneur).order('ordre'),
    db.from('rendezvous_fiches').select('id,nom,path,resume').eq('rendezvous_id',rdv.id).order('created_at'),
  ]);
  if(catalogue.error||fiches.error)throw new Error('Articles ou fiches chantier indisponibles.');
  const documents=await Promise.all((fiches.data??[]).map(async f=>{
    const {data:url}=await db.storage.from('documents').createSignedUrl(f.path,120);
    return {id:f.id,nom:f.nom,resume:f.resume,url:url?.signedUrl??null};
  }));
  // Les techniciens d'un partenaire ne reçoivent jamais le bordereau de prix de l'entreprise.
  return {catalogue:tech.partenaire_id?[]:catalogue.data??[],documents};
});
export const enregistrerDossierMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({updated_at:z.string(),saisie:saisieDossierMission}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {db,tech,rdv}=await dossierMission(data,true);
  const {data:saved,error}=await db.from('rendezvous').update(data.saisie).eq('id',rdv.id).eq('mission_technicien_id',tech.id).eq('updated_at',data.updated_at).is('termine_at',null).select('id').maybeSingle();
  if(error||!saved)throw new Error('Le dossier a changé. Actualisez avant de réessayer.');
  return {ok:true};
});
export const photosMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>dossier.parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {db,rdv}=await dossierMission(data);
  const {data:rows,error}=await db.from('rendezvous_photos').select('id,path,categorie,legende').eq('rendezvous_id',rdv.id).order('created_at').limit(60);
  if(error) throw new Error('Photos indisponibles.');
  const {data:urls}=await db.storage.from('chantier-photos').createSignedUrls((rows??[]).map(p=>p.path),120);
  return (rows??[]).map((p,i)=>({id:p.id,categorie:p.categorie,legende:p.legende,url:urls?.[i]?.signedUrl??null}));
});
export const ajouterPhotoMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({categorie:z.string().refine(c=>Object.hasOwn(RETOUR_CATEGORIES_LABELS,c),'Catégorie inconnue'),legende:z.string().trim().max(160).default(''),data_url:z.string().max(4_500_000)}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {db,rdv}=await dossierMission(data,true);
  const match=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(data.data_url);
  if(!match?.[1]||!match[2]) throw new Error('Photo non prise en charge.');
  const binary=atob(match[2]);
  if(binary.length>3_500_000) throw new Error('Photo trop lourde.');
  const {count}=await db.from('rendezvous_photos').select('id',{head:true,count:'exact'}).eq('rendezvous_id',rdv.id);
  if((count??0)>=40) throw new Error('Maximum de photos atteint.');
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const path=`${rdv.id}/mission-${crypto.randomUUID()}.${match[1]==='image/png'?'png':match[1]==='image/webp'?'webp':'jpg'}`;
  const {error:up}=await db.storage.from('chantier-photos').upload(path,bytes,{contentType:match[1]});
  if(up) throw new Error('Envoi de la photo impossible.');
  const {error}=await db.from('rendezvous_photos').insert({rendezvous_id:rdv.id,path,source:'equipe',categorie:data.categorie,legende:data.legende||null});
  if(error) {await db.storage.from('chantier-photos').remove([path]);throw new Error('Enregistrement de la photo impossible.');}
  return {ok:true};
});
export const retirerPhotoMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({photo_id:z.string().uuid()}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {db,rdv}=await dossierMission(data,true);
  const {data:p}=await db.from('rendezvous_photos').select('path').eq('id',data.photo_id).eq('rendezvous_id',rdv.id).maybeSingle();
  if(!p) throw new Error('Photo inaccessible.');
  const {error}=await db.from('rendezvous_photos').delete().eq('id',data.photo_id).eq('rendezvous_id',rdv.id);
  if(error) throw new Error('Suppression impossible.');
  const {count}=await db.from('rendezvous_photos').select('id',{count:'exact',head:true}).eq('path',p.path);
  if(!count) await db.storage.from('chantier-photos').remove([p.path]);
  return {ok:true};
});
export const lirePvMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>dossier.extend({modele_id:z.string().uuid().optional()}).parse(raw)).handler(async({data})=>{
  const {pvMission}=await import('./mission-terrain.server');
  const {modele,modeles,rempli,rdv,equipe_client}=await pvMission(data);
  return {modele,modeles:modeles.map(m=>({id:m.id,nom:m.nom})),rempli,client:rdv.client_nom,telephone:rdv.client_telephone,email:rdv.client_email,adresse:rdv.adresse,cp_ville:rdv.cp_ville,type:rdv.type,technicien:rdv.technicien,reseau_client:rdv.reseau_client,equipe_client};
});
export const enregistrerPvMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({modele_id:z.string().uuid().optional(),valeurs:z.record(z.string(),z.union([z.string().max(4000),z.boolean(),z.null()])),signature_client:z.string().max(1_500_000).nullable(),signature_technicien:z.string().max(1_500_000).nullable(),signataire_nom:z.string().trim().max(160)}).parse(raw)).handler(async({data})=>{
  const {pvMission,dossierMission}=await import('./mission-terrain.server');
  await dossierMission(data,true);
  const {db,rdv,tech,modele,rempli}=await pvMission(data);
  if(!modele) throw new Error('Aucun PV disponible pour ce chantier.');
  for(const signature of [data.signature_client,data.signature_technicien]) if(signature&&!/^data:image\/(png|jpeg|webp);base64,/.test(signature)) throw new Error('Signature invalide.');
  const row={rendezvous_id:rdv.id,modele_id:modele.id,valeurs:data.valeurs as NonNullable<Json>,...fusionnerSignatures(rempli,data,new Date().toISOString()),signataire_nom:!data.signature_client&&rempli?.signature_client?rempli.signataire_nom:data.signataire_nom,technicien:tech.nom};
  const result=rempli?await db.from('rapport_remplis').update(row).eq('id',rempli.id).eq('rendezvous_id',rdv.id).select('public_token').single():await db.from('rapport_remplis').insert(row).select('public_token').single();
  if(result.error) throw new Error('Enregistrement du PV impossible.');
  return {ok:true,public_token:result.data.public_token};
});
export const envoyerPvClientMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({destinataire:z.string().trim().email().max(255)}).parse(raw)).handler(async({data})=>{
  const {pvMission}=await import('./mission-terrain.server');
  const {rdv,modele,rempli,equipe_client}=await pvMission(data);
  if(!modele || !rempli) throw new Error('Enregistrez le PV avant de l’envoyer.');
  const {sendTemplateEmail}=await import('./email-templates/send-email');
  const {lienClientPv}=await import('./lien-pv');
  const resultat=await sendTemplateEmail('rapport-donneur',data.destinataire,{idempotencyKey:`pv-client-mission-${rempli.id}-${crypto.randomUUID()}`,templateData:{modele_nom:modele.nom,donneur_ordre:modele.donneur_ordre,equipe_client,client_nom:rdv.client_nom,adresse:[rdv.adresse,rdv.cp_ville].filter(Boolean).join(', '),rapport_url:lienClientPv('https://irvetechnologie.fr',rempli.public_token,rempli.signature_client),signature_a_demander:!rempli.signature_client,zip_url:null}});
  if(!resultat.sent) throw new Error('Email non envoyé (adresse bloquée ou service indisponible).');
  return {ok:true};
});
export const lireColleguesMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>tournee.parse(raw)).handler(async({data})=>{
  const {positionsCollegues}=await import('./mission-terrain.server');
  return (await positionsCollegues(data)).collegues;
});
export const partagerPositionMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>tournee.extend({position:z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180)}).nullable()}).parse(raw)).handler(async({data})=>{
  const {accesMission,positionsCollegues}=await import('./mission-terrain.server');
  if(!data.position) {const {tech,db}=await accesMission(data);const {error}=await db.from('mission_positions').delete().eq('technicien_id',tech.id);if(error)throw new Error('Arrêt du partage impossible. Réessayez.');return {ok:true};}
  const {tech,db}=await positionsCollegues(data);
  const {error}=await db.from('mission_positions').upsert({technicien_id:tech.id,tournee_id:data.tournee_id,...data.position,updated_at:new Date().toISOString()});
  if(error) throw new Error('Partage de position impossible.');
  return {ok:true};
});
/** Client hardware: stations handed to the technician and those he scans as installed on his own chantier. */
export const bornesMission=createServerFn({method:'GET'}).inputValidator((raw:unknown)=>acces.extend({id:z.string().uuid().optional()}).parse(raw)).handler(async({data})=>{
  const {accesMission,dossierMission}=await import('./mission-terrain.server');
  const {bornesTechnicien}=await import('./materiel-client.server');
  if(data.id){const {tech,db,rdv}=await dossierMission({token:data.token,session:data.session,id:data.id});return bornesTechnicien(db,tech.id,rdv.id);}
  const {tech,db}=await accesMission(data);
  return bornesTechnicien(db,tech.id,null);
});
export const poserBorneMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({code:z.string().trim().min(1).max(2000)}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {poserBorne,exigerSuiviBornes}=await import('./materiel-client.server');
  const {tech,db,rdv}=await dossierMission(data);
  const {data:lien}=await db.from('rendezvous').select('partenaire_id').eq('id',rdv.id).maybeSingle();
  await exigerSuiviBornes(db,lien?.partenaire_id??null);
  return poserBorne(db,tech,{id:rdv.id,partenaire_id:lien?.partenaire_id??null,reseau_client:rdv.reseau_client},data.code);
});
export const borneDefectueuseMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({code:z.string().trim().min(1).max(2000),motif:z.string().trim().max(200).nullable().optional()}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {declarerBorneDefectueuse,exigerSuiviBornes}=await import('./materiel-client.server');
  const {tech,db,rdv}=await dossierMission(data);
  const {data:lien}=await db.from('rendezvous').select('partenaire_id').eq('id',rdv.id).maybeSingle();
  await exigerSuiviBornes(db,lien?.partenaire_id??null);
  return declarerBorneDefectueuse(db,tech,{id:rdv.id,partenaire_id:lien?.partenaire_id??null,reseau_client:rdv.reseau_client},data.code,data.motif);
});
export const annulerPoseBorneMission=createServerFn({method:'POST'}).inputValidator((raw:unknown)=>dossier.extend({borne_id:z.string().uuid()}).parse(raw)).handler(async({data})=>{
  const {dossierMission}=await import('./mission-terrain.server');
  const {annulerPose}=await import('./materiel-client.server');
  const {tech,db,rdv}=await dossierMission(data);
  return annulerPose(db,tech,rdv.id,data.borne_id);
});
