import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Flag, Home, Search, MapPin, LocateFixed, LogOut, Maximize2, Navigation, Pause, Phone, Play, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { InterventionsMap, type MapMarker } from '@/components/InterventionsMap';
import { MissionPhotos } from '@/components/MissionPhotos';
import { MissionBornes } from '@/components/MissionBornes';
import { statutAffiche } from '@/lib/echec-chantier';
import { MissionPv } from '@/components/MissionPv';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MissionNotifications } from '@/components/MissionNotifications';
import { MissionAdresse } from '@/components/MissionAdresse';
import { MissionDossier } from '@/components/MissionDossier';
import { MissionRdvCard } from '@/components/MissionRdvCard';
import { EnteteMission } from '@/components/EnteteMission';
import { EtapeMission } from '@/components/EtapeMission';
import MotifRetardDemarrage from '@/components/MotifRetardDemarrage';
import DemarrageManuel from '@/components/DemarrageManuel';
import { DetailsMissionButton } from '@/components/DetailsMissionButton';
import { InstallerMission } from '@/components/InstallerMission';
import { MissionPushInvite } from '@/components/MissionPushInvite';
import { pvPourReseau } from '@/lib/rapport-modeles';
import { creneauTexte } from '@/lib/creneau';
import { etatAccesMission, ouvrirMission, lireMission, quitterMission, actionMission, photosMission, lireColleguesMission, partagerPositionMission } from '@/lib/mission-terrain.functions';
import { decalerJourMission, jourMissionTerrain, lundiMissionTerrain, rechercherMission, semaineMissionTerrain, ongletMission, compterOngletsMission, missionDuJour, ONGLETS_MISSION, type OngletMission, missionsCartographiables, positionMissionAncienne } from '@/lib/mission-terrain';
import { trajetEntreDeuxPoints } from '@/lib/routing.functions';
import { minutesTravaillees } from '@/lib/planning-terrain';
import { telLien, wazeLien } from '@/lib/contact-client';
import { libelleTypeChantier, styleStatut } from '@/lib/planning-styles';
import { estChantierTriphase } from '@/lib/chantier-phase';
import { peutAnnulerDemarrage } from '@/lib/demarrage-chantier';
import { suivrePosition } from '@/lib/suivi-position';
export const Route=createFileRoute('/mission/$token')({validateSearch:(search)=>({q:typeof search['q']==='string'?search['q']:'',onglet:typeof search['onglet']==='string'?search['onglet']:'',semaine:typeof search['semaine']==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(search['semaine'])&&!Number.isNaN(Date.parse(search['semaine']))?search['semaine']:''}),head:({params})=>({meta:[{title:'IRVE Tech — Mission chantier'},{name:'description',content:'Missions affectées, photos, PV et carte de votre tournée IRVE.'},{property:'og:title',content:'IRVE Tech — Mission chantier'},{property:'og:description',content:'Espace privé du technicien invité.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex,nofollow'},{name:'apple-mobile-web-app-title',content:'IRVE Tech'}],links:[{rel:'manifest',href:`/api/public/manifest-mission?token=${params.token}`}]}),component:MissionPage});
const coutCarburant=(km:number)=>Math.round(km*0.14*10)/10;
const eur=(v:number)=>v.toLocaleString('fr-FR',{minimumFractionDigits:v%1?1:0,maximumFractionDigits:1});
const ONGLETS_INFO:Record<OngletMission,{label:string;actif:string;repos:string;point:string}>={
 a_faire:{label:'À faire',actif:'border-blue-600 bg-blue-600 text-white',repos:'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300',point:'bg-blue-600'},
 en_cours:{label:'En cours',actif:'border-amber-500 bg-amber-500 text-black',repos:'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300',point:'bg-amber-500'},
 a_replanifier:{label:'À replanifier',actif:'border-orange-500 bg-orange-500 text-white',repos:'border-orange-500/50 bg-orange-500/10 text-orange-700 dark:text-orange-300',point:'bg-orange-500'},
 termine:{label:'Terminé',actif:'border-green-600 bg-green-600 text-white',repos:'border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-300',point:'bg-green-600'},
 probleme:{label:'En pause / Problème',actif:'border-red-600 bg-red-600 text-white',repos:'border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300',point:'bg-red-600'},
};
function MissionPage(){
 const {token}=Route.useParams(),qc=useQueryClient(),filtres=Route.useSearch(),navigate=Route.useNavigate();
 const [adresseOuverte,setAdresseOuverte]=useState(false),[joursOuverts,setJoursOuverts]=useState<Record<string,boolean>>({});
 const etat=useServerFn(etatAccesMission),ouvrir=useServerFn(ouvrirMission),lire=useServerFn(lireMission),quitter=useServerFn(quitterMission),agir=useServerFn(actionMission),lirePhotos=useServerFn(photosMission),colleguesFn=useServerFn(lireColleguesMission),partager=useServerFn(partagerPositionMission),trajet=useServerFn(trajetEntreDeuxPoints);
 const [session,setSession]=useState<string|null>(null),[hydrate,setHydrate]=useState(false),[pin,setPin]=useState(''),[confirmation,setConfirmation]=useState(''),[erreur,setErreur]=useState<string|null>(null),[busy,setBusy]=useState(false),[active,setActive]=useState<string|null>(null),[photos,setPhotos]=useState(false),[pv,setPv]=useState(false),[carteGrande,setCarteGrande]=useState(false),[geo,setGeo]=useState(false),[position,setPosition]=useState<{lat:number;lng:number}|null>(null),[maintenant,setMaintenant]=useState(Date.now()),[trajetInfo,setTrajetInfo]=useState<{nom:string;km:number;minutes:number;ancien:boolean}|null>(null);
 const [partageConfirme,setPartageConfirme]=useState(false);
 const [tourChoisie,setTourChoisie]=useState<string|null>(null);
 const partageRef=useRef(partager);partageRef.current=partager;
 const arretPartageRef=useRef<Promise<unknown>>(Promise.resolve());
 const [dossierModifie,setDossierModifie]=useState(false);
 const [details,setDetails]=useState(false),[autres,setAutres]=useState(false);
 const [replanification,setReplanification]=useState(false),[motifReplanification,setMotifReplanification]=useState(''),[motifRetard,setMotifRetard]=useState('');
 useEffect(()=>{setSession(localStorage.getItem(`mission-session-${token}`));setHydrate(true);},[token]);
 // Le manifeste du site ouvre l'espace pro : ici on pointe l'application installée sur la page terrain.
 const e=useQuery({queryKey:['mission-acces',token],queryFn:()=>etat({data:{token}}),retry:false});
 const q=useQuery({queryKey:['mission-terrain',token,session],queryFn:()=>{if(!session)throw new Error('Code requis.');return lire({data:{token,session}});},enabled:hydrate&&Boolean(session),refetchInterval:30_000,retry:false});
 const toutes=q.data?.missions??[];
 const estTermine=(m:typeof toutes[number])=>Boolean(m.termine_at)||['termine','realise'].includes(m.statut);
 const ouvertes=toutes.filter(m=>!estTermine(m)&&m.statut!=='annule');
 const lundi=filtres.semaine||lundiMissionTerrain(maintenant);
 const semaineJours=semaineMissionTerrain(toutes,lundi);
 const semaine=semaineJours.flatMap(j=>j.items);
 const recherche=rechercherMission(toutes,filtres.q);
 const onglet:OngletMission=(ONGLETS_MISSION as readonly string[]).includes(filtres.onglet)?filtres.onglet as OngletMission:'a_faire';
 const dansOnglet=(m:typeof toutes[number])=>ongletMission(m,maintenant)===onglet;
 const compteOnglets=compterOngletsMission(toutes,maintenant);
 const semaineOnglet=semaine.filter(dansOnglet);
 const horsSemaine=toutes.filter(m=>dansOnglet(m)&&!semaine.some(r=>r.id===m.id));
 const jourOuvert=(j:string)=>joursOuverts[j]??j===jourMissionTerrain(maintenant);
 const nomJour=(j:string)=>new Date(`${j}T12:00:00Z`).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'long'});
 const modifierSemaine=(jours:number)=>{setJoursOuverts({});void navigate({search:prev=>({...prev,semaine:decalerJourMission(lundi,jours)})});};
 const aujourdHui=new Date(maintenant).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
 const mission=toutes.find(m=>m.id===active)??missionDuJour(toutes,maintenant)??null;
 const missionTerminee=mission?estTermine(mission):false;
 const preuves=useQuery({queryKey:['mission-photos',token,mission?.id],queryFn:()=>{if(!session||!mission)throw new Error('Dossier indisponible.');return lirePhotos({data:{token,session,id:mission.id}});},enabled:Boolean(session&&mission),retry:false});
 const photoEnregistree=(preuves.data?.length??0)>0;
 const tournees=[...new Map(ouvertes.filter(m=>m.tournee_id).map(m=>[m.tournee_id!,m])).values()];
 const tour=(tourChoisie&&tournees.some(m=>m.tournee_id===tourChoisie)?tourChoisie:null)??(tournees.some(m=>m.tournee_id===mission?.tournee_id)?mission?.tournee_id:null)??tournees[0]?.tournee_id??null;
 const base=q.data?.base??null;
 const arrivee=useQuery({queryKey:['mission-depart',token,mission?.id,base?.lat,base?.lng,mission?.lat,mission?.lng],queryFn:()=>{
  if(!base||mission?.lat==null||mission.lng==null)throw new Error('Trajet indisponible.');
  return trajet({data:{from:{lat:base.lat,lng:base.lng},to:{lat:Number(mission.lat),lng:Number(mission.lng)}}});
 },enabled:Boolean(session&&base&&mission?.lat!=null&&mission?.lng!=null&&!q.error),staleTime:300_000,retry:false});
 const collegues=useQuery({queryKey:['mission-collegues',token,tour],queryFn:()=>{if(!session||!tour)throw new Error('Tournée indisponible.');return colleguesFn({data:{token,session,tournee_id:tour}});},enabled:Boolean(session&&tour&&q.data&&!q.error),refetchInterval:30_000,retry:false});
 useEffect(()=>{const t=setInterval(()=>setMaintenant(Date.now()),30_000);return()=>clearInterval(t);},[]);
 useEffect(()=>{
  if(!geo||!session||!tour)return;
  if(!navigator.geolocation){setGeo(false);setErreur('Localisation non disponible sur cet appareil.');return;}
  setPartageConfirme(false);
  const attenteArret=arretPartageRef.current;
  const arreter=suivrePosition({gps:navigator.geolocation,
   envoyer:async position=>{await attenteArret;return partageRef.current({data:{token,session,tournee_id:tour,position}});},
   afficher:setPosition,confirmer:()=>setPartageConfirme(true),
   erreur:message=>{setErreur(message);setGeo(false);setPartageConfirme(false);},
  });
  return()=>{arretPartageRef.current=arreter();};
 },[geo,session,tour,token]);
 useEffect(()=>{if(q.error){setGeo(false);setSession(null);localStorage.removeItem(`mission-session-${token}`);}},[q.error,token]);
 async function connexion(){if(!e.data?.code_defini&&pin!==confirmation){setErreur('Les deux codes sont différents.');return;}setBusy(true);setErreur(null);try{const res=await ouvrir({data:{token,pin}});localStorage.setItem(`mission-session-${token}`,res.session);setSession(res.session);setPin('');setConfirmation('');}catch(e){setErreur(e instanceof Error?e.message:'Connexion impossible.');}finally{setBusy(false);}}
 async function action(a:'commencer'|'suspendre'|'cloturer'|'annuler_demarrage'|'replanifier'|'annuler_validation',demarreAt?:string){
  if(!session||!mission)return;if(a==='cloturer'&&!photoEnregistree){setErreur('Ajoutez au moins une photo enregistrée avant de clôturer le chantier.');return;}if(a==='cloturer'&&!window.confirm('Confirmer la clôture de ce chantier ?'))return;
  if(a==='annuler_validation'&&!window.confirm('Annuler cette validation faite par erreur ? Le chantier repasse en cours. Photos, signatures et facturation sont conservées. Aucun email ne sera envoyé ; un email déjà envoyé ne peut pas être rappelé.'))return;
  if(a==='annuler_demarrage'&&!window.confirm('Annuler ce démarrage fait par erreur ? Le chantier repasse en confirmé, sans email. Les photos et documents sont conservés.'))return;
  setBusy(true);setErreur(null);
  try{const fini=mission;await agir({data:{token,session,id:fini.id,action:a,...(a==='replanifier'?{motif:motifReplanification}:{}),...(demarreAt?{demarre_at:demarreAt}:{}),...(a==='commencer'&&motifRetard.trim()?{motif_retard:motifRetard.trim()}:{})}});if(a==='commencer')setMotifRetard('');
   if(a==='cloturer'||a==='replanifier'){
    setReplanification(false);setMotifReplanification('');
    const disponibles=ouvertes.filter(m=>m.id!==fini.id&&['a_faire','en_cours'].includes(ongletMission(m)??''));
    const suivants=disponibles.filter(m=>m.tournee_id===fini.tournee_id&&(m.tournee_ordre??0)>(fini.tournee_ordre??0));
    const suivant=suivants.sort((a,b)=>(a.tournee_ordre??0)-(b.tournee_ordre??0))[0]??missionDuJour(disponibles,maintenant);
    setActive(suivant?.id??null);setDetails(false);toast.success(suivant?`Chantier suivant : ${suivant.client_nom}`:a==='replanifier'?'Dossier signalé à replanifier.':'Chantier clôturé.');window.setTimeout(()=>document.getElementById('dossier-mission')?.scrollIntoView({behavior:'smooth',block:'start'}),0);
    const depart=position??(fini.lat!=null&&fini.lng!=null?{lat:Number(fini.lat),lng:Number(fini.lng)}:null);
    if(suivant&&depart&&suivant.lat!=null&&suivant.lng!=null){const r=await trajet({data:{from:depart,to:{lat:Number(suivant.lat),lng:Number(suivant.lng)}}});if(!r.indisponible)setTrajetInfo({nom:suivant.client_nom,km:r.km,minutes:r.minutes,ancien:false});}
   }
   await Promise.all([qc.invalidateQueries({queryKey:['mission-terrain',token]}),qc.invalidateQueries({queryKey:['mission-notifications',token]})]);
   if(a==='annuler_validation')toast.success('Validation annulée, chantier remis en cours, sans email.');
   if(a==='annuler_demarrage')toast.success('Démarrage annulé, sans email.');
  }catch(e){setErreur(e instanceof Error?e.message:'Action impossible.');}finally{setBusy(false);}
 }
 const localisees=missionsCartographiables(toutes);
 const markers:MapMarker[]=[...localisees.map(m=>({id:m.id,lat:Number(m.lat),lng:Number(m.lng),label:m.client_nom,sub:[libelleTypeChantier(m.type,m.nature_dossier),m.adresse,m.cp_ville].filter(Boolean).join(' · '),statut:m.statut,probleme:Boolean(m.probleme),triphase:estChantierTriphase(m),date:m.date_debut})),...(collegues.data??[]).map(c=>({id:`tech:${c.technicien_id}`,lat:c.lat,lng:c.lng,label:c.nom,sub:`${positionMissionAncienne(c.updated_at,maintenant)?'Position ancienne · ':''}${new Date(c.updated_at).toLocaleTimeString('fr-FR')}`,statut:'en_cours'}))];
 function ouvrirDossier(id:string){
  if(dossierModifie&&!window.confirm('Quitter ce dossier sans enregistrer ?'))return;
  setActive(id);setDetails(true);setCarteGrande(false);
  window.setTimeout(()=>document.getElementById('dossier-mission')?.scrollIntoView({behavior:'smooth',block:'start'}),0);
 }
 async function choisirCarte(id:string){if(!id.startsWith('tech:')){ouvrirDossier(id);return;}const c=collegues.data?.find(c=>`tech:${c.technicien_id}`===id);if(!c)return;
  let from=position;if(!from){try{from=await new Promise<{lat:number;lng:number}>((ok,ko)=>navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude}),ko,{timeout:15000}));}catch{setErreur('Autorisez la localisation pour calculer le trajet vers votre collègue.');return;}}
  const r=await trajet({data:{from,to:{lat:c.lat,lng:c.lng}}});if(r.indisponible){setErreur('Calcul routier indisponible.');return;}setTrajetInfo({nom:c.nom,km:r.km,minutes:r.minutes,ancien:positionMissionAncienne(c.updated_at)});
 }
 const minutes=mission?minutesTravaillees(mission,maintenant):null;
 const retard=mission&&!mission.demarre_at&&new Date(mission.date_debut).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})===aujourdHui?Math.floor((maintenant-new Date(mission.date_debut).getTime())/60_000):0;
 const stMission=mission?styleStatut(statutAffiche(mission)):null;
 const carte=<InterventionsMap markers={markers} activeId={mission?.id} onSelect={id=>void choisirCarte(id)} height={carteGrande?Math.max(300,window.innerHeight-200):380} positionLive={position} bases={base?[{lat:base.lat,lng:base.lng,label:`${q.data?.nom??'Moi'} · ${base.adresse}`}]:[]} routeCoords={arrivee.data&&!arrivee.data.indisponible?arrivee.data.coords:null} routeLabel={arrivee.data&&!arrivee.data.indisponible?`Départ → chantier · ${arrivee.data.km} km · ${arrivee.data.minutes} min`:undefined} scrollWheelZoom={carteGrande}/>;
 return <main className="pro-shell min-h-screen w-full overflow-x-hidden bg-background text-foreground"><div className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-4 sm:py-4 space-y-4">
 <header className="flex items-center justify-between gap-3 border-b border-border pb-4"><div className="flex items-center gap-3 min-w-0"><BrandLogo className="h-12 w-12"/><div><h1 className="font-bold text-xl">Mission chantier</h1><p className="text-sm text-primary font-semibold">{q.data?.nom??e.data?.nom??'Borne de l’Ouest'}</p></div></div><div className="flex gap-1 items-center"><ThemeToggle/>{session&&q.data&&<><Button variant="ghost" size="icon" aria-label="Mon adresse de départ" onClick={()=>setAdresseOuverte(true)}><Home/></Button><MissionNotifications token={token} session={session} onSelect={id=>void choisirCarte(id)}/></>}{session&&<Button variant="ghost" size="icon" aria-label="Déconnexion terrain" onClick={async()=>{setGeo(false);try{await quitter({data:{token,session}});}catch{}localStorage.removeItem(`mission-session-${token}`);setSession(null);qc.removeQueries({queryKey:['mission-terrain',token]});qc.removeQueries({queryKey:['mission-collegues',token]});qc.removeQueries({queryKey:['mission-notifications',token]});}}><LogOut/></Button>}</div></header>
 {!e.error&&<InstallerMission/>}
 {session&&q.data&&!q.error&&<MissionPushInvite token={token} session={session}/>}
 {(erreur||e.error||q.error)&&<p role="alert" className="text-destructive border border-destructive rounded-md p-3">{erreur??e.error?.message??q.error?.message}</p>}
 {!hydrate||e.isPending?<p>Chargement…</p>:!session&&!e.error?<form className="max-w-md mx-auto space-y-4 py-8" onSubmit={ev=>{ev.preventDefault();void connexion();}}><h2 className="text-lg font-bold">{e.data?.code_defini?'Votre code personnel':'Créer votre code personnel'}</h2><label className="block text-sm">Code à six chiffres<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} pattern="[0-9]{6}" aria-label="Code personnel" value={pin} onChange={ev=>setPin(ev.target.value.replace(/\D/g,''))} className="w-full mt-2 border border-border bg-background rounded-md p-3"/></label>{!e.data?.code_defini&&<label className="block text-sm">Confirmer le code<input type="password" inputMode="numeric" maxLength={6} aria-label="Confirmer le code" value={confirmation} onChange={ev=>setConfirmation(ev.target.value.replace(/\D/g,''))} className="w-full mt-2 border border-border bg-background rounded-md p-3"/></label>}<Button disabled={busy||pin.length!==6} className="w-full">{busy?'Ouverture…':'Ouvrir mes missions'}</Button></form>:null}
 {session&&q.isPending&&<p>Chargement de vos missions…</p>}
 {session&&q.data&&!q.error&&<>
 {!base&&<MissionAdresse token={token} session={session} adresse={null}/>}
 <Dialog open={adresseOuverte} onOpenChange={setAdresseOuverte}><DialogContent className="pro-shell"><DialogHeader><DialogTitle>Mon point de départ privé</DialogTitle></DialogHeader><MissionAdresse token={token} session={session} adresse={base?.adresse??null} onSaved={()=>setAdresseOuverte(false)}/></DialogContent></Dialog>
 <div className="grid grid-cols-1 lg:grid-cols-2 gap-5"><div className="min-w-0 space-y-4">
 {mission&&stMission?<article id="dossier-mission" className="mx-auto w-full max-w-3xl min-w-0 scroll-mt-3 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
 <EnteteMission rdv={{...mission,lat:mission.lat==null?null:Number(mission.lat),lng:mission.lng==null?null:Number(mission.lng)}}/>
 <div className="space-y-0 p-5 sm:p-6">
 <DetailsMissionButton ouvert={details} onToggle={()=>setDetails(v=>!v)}/>
 <div hidden={!details}><MissionDossier key={mission.id} token={token} session={session} rdv={mission} termine={missionTerminee} onDirtyChange={setDossierModifie}/></div>
 <EtapeMission titre="Arrivée sur site" detail={mission.demarre_at?`Validée à ${new Date(mission.demarre_at).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`:`${creneauTexte(mission.date_debut,mission.creneau_fin)} prévu`} etat={mission.demarre_at?'termine':'active'} icone={<MapPin/>}>
 {!mission.demarre_at&&!missionTerminee&&<><MotifRetardDemarrage valeur={motifRetard} onChange={setMotifRetard}/><Button className="mt-3 min-h-12 h-auto w-full whitespace-normal px-2 py-3 font-bold" disabled={busy||dossierModifie} onClick={()=>void action('commencer')}><Play/>Je suis arrivé — démarrer</Button><DemarrageManuel occupe={busy} desactive={dossierModifie} onDemarrer={iso=>void action('commencer',iso)}/></>}
 </EtapeMission>
 <EtapeMission titre={mission.type==='maintenance'?'Maintenance, photos et contrôle':'Matériel, photos et métrage'} etat={mission.demarre_at?'active':'attente'} icone={<Camera/>}>
 {(mission.demarre_at||missionTerminee)&&<><Button variant="outline" className="mt-3 h-12 w-full text-base font-bold" onClick={()=>setPhotos(true)}><Camera/>Photos</Button>{mission.type!=='maintenance'&&mission.suivi_bornes&&session&&<MissionBornes token={token} session={session} id={mission.id}/>}<Button variant="outline" className="mt-2 h-auto min-h-11 w-full whitespace-normal" onClick={()=>setDetails(true)}>Matériel, articles et retour de travaux</Button></>}
 </EtapeMission>
 <EtapeMission titre="Rapport et signatures" detail="Rapport du donneur d’ordre" etat="attente" icone={<ClipboardCheck/>}>
 {pvPourReseau(mission.reseau_client)?.kind!=='crm'&&<Button variant="outline" className="mt-3 h-12 w-full text-base font-bold" onClick={()=>setPv(true)}><ClipboardCheck/>Ouvrir le PV / rapport</Button>}
 {(()=>{const attendu=pvPourReseau(mission.reseau_client);return attendu?<p className="mt-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-center text-sm font-semibold">{attendu.kind==='pv'?`PV ${attendu.cle} à faire signer en fin d'intervention`:`Pas de PV : à remplir dans ${attendu.outil}`}</p>:null;})()}
 </EtapeMission>
 <EtapeMission titre="Clôture" detail={missionTerminee?'Intervention terminée':'Finaliser le chantier'} etat={missionTerminee?'termine':'attente'} icone={<Flag/>} dernier>
 {!missionTerminee&&<Button variant="outline" className="mt-3 h-auto min-h-12 w-full whitespace-normal border-destructive/40 font-bold text-destructive" disabled={busy||dossierModifie} onClick={()=>{setMotifReplanification('');setReplanification(true);}}>Dossier à replanifier</Button>}
 {mission.statut==='non_realise'&&<p className="mt-2 text-sm font-semibold text-destructive">Dossier à replanifier — non clôturé. Une nouvelle date doit être définie dans le Planning.</p>}
 {!missionTerminee&&mission.demarre_at&&<><Button className="mt-3 h-auto min-h-14 w-full whitespace-normal bg-operational py-3 font-bold text-operational-foreground" disabled={busy||dossierModifie||preuves.isFetching||!photoEnregistree} onClick={()=>void action('cloturer')}><Flag/>Clôturer le chantier</Button><Button variant="outline" className="mt-3 h-auto min-h-12 w-full whitespace-normal font-bold" disabled={busy||dossierModifie} onClick={()=>void action(mission.statut==='en_pause'?'commencer':'suspendre')}>{mission.statut==='en_pause'?<Play/>:<Pause/>}{mission.statut==='en_pause'?'Reprendre les travaux':'Travaux partiellement réalisés — arrêter'}</Button></>}
 {!missionTerminee&&!photoEnregistree&&<p className="mt-2 text-sm font-semibold text-destructive">{preuves.isFetching?'Vérification des photos…':'Ajoutez au moins une photo enregistrée pour pouvoir clôturer le chantier.'}</p>}
 {missionTerminee&&<Button variant="outline" className="mt-3 h-auto min-h-12 w-full whitespace-normal border-destructive/40 font-bold text-destructive" disabled={busy||dossierModifie} onClick={()=>void action('annuler_validation')}>Annuler la validation par erreur</Button>}
 {mission.statut==='en_pause'&&<p className="mt-2 text-xs font-semibold text-muted-foreground">Partiellement réalisé — temps arrêté, partenaire informé de la pause.</p>}
 {minutes!=null&&<p className="mt-2 text-xs text-muted-foreground">Temps travaillé : {Math.floor(minutes/60)} h {Math.floor(minutes%60)} min</p>}
 <Button variant="outline" className="mt-3 h-auto min-h-9 w-full whitespace-normal text-sm font-semibold text-muted-foreground" aria-expanded={autres} onClick={()=>setAutres(v=>!v)}>{autres?'Masquer les autres actions':'Un souci ? Autres actions'}<span aria-hidden="true">{autres?'⌃':'⌄'}</span></Button>
 {autres&&<Button variant="outline" className="mt-3 h-auto min-h-12 w-full whitespace-normal text-destructive" onClick={()=>setDetails(true)}>Signaler un problème sur ce chantier</Button>}
 {autres&&peutAnnulerDemarrage(mission)&&<Button variant="outline" className="mt-3 h-auto min-h-12 w-full whitespace-normal text-destructive" disabled={busy||dossierModifie} onClick={()=>void action('annuler_demarrage')}>Annuler le démarrage par erreur — sans email</Button>}
 {mission.probleme&&<p className="mt-2 rounded-md border border-destructive/40 p-3 text-sm text-destructive">{mission.probleme_note??'Chantier problématique'}</p>}
 </EtapeMission>
 {retard>=15&&<p className="mt-3 text-sm text-destructive">Rendez-vous prévu depuis {retard} min</p>}
 </div>
 </article>:<p className="py-8 text-muted-foreground">Aucun chantier à faire pour le moment.</p>}
 </div><div className="min-w-0 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Ma tournée</h2><Button variant={geo?'default':'outline'} disabled={!tour} onClick={()=>{setErreur(null);setPartageConfirme(false);if(!geo)setTourChoisie(tour);setGeo(v=>!v);}}><LocateFixed/>{geo?'Arrêter le partage':'Partager ma position'}</Button></div>
 {tournees.length>1&&<label className="block text-sm font-semibold">Tournée partagée<select className="mt-1 block w-full rounded-md border border-border bg-background p-2" value={tour??''} onChange={e=>{setGeo(false);setTourChoisie(e.target.value);}}>{tournees.map(m=><option key={m.tournee_id} value={m.tournee_id??''}>{creneauTexte(m.date_debut)} · {m.client_nom}</option>)}</select></label>}
 {!tour&&<p className="text-sm text-muted-foreground">Aucune tournée partagée active. L’équipe doit regrouper vos chantiers en tournée pour partager votre position avec ses membres. Le bouton de localisation sur la carte reste disponible pour vous situer.</p>}{carte}
 <p className="text-sm font-semibold">{localisees.length} chantier(s) localisé(s) sur {toutes.length} affecté(s)</p>
 {localisees.length<toutes.length&&<details className="border-y border-border py-2"><summary className="cursor-pointer text-sm font-semibold">Adresse à localiser ({toutes.length-localisees.length})</summary>{toutes.filter(m=>!localisees.some(l=>l.id===m.id)).map(m=><Button key={m.id} variant="ghost" className="block h-auto w-full whitespace-normal text-left" onClick={()=>setActive(m.id)}><strong>{m.client_nom}</strong><span className="block text-xs text-muted-foreground">{m.adresse} {m.cp_ville}</span></Button>)}</details>}
 <div className="flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-600"/>Planifié</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-amber-500 bg-linear-to-r from-amber-500 from-50% to-transparent to-50%"/>En cours</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-amber-500 bg-linear-to-r from-amber-500 from-50% to-transparent to-50%"/>En pause</span><span className="inline-flex items-center gap-1.5"><span className="text-red-600 font-bold leading-none">▲</span>Problématique</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-teal-600"/>Terminé</span></div>
 {arrivee.isFetching&&<p className="text-sm text-muted-foreground">Calcul du trajet depuis mon adresse…</p>}
 {arrivee.data&&!arrivee.data.indisponible&&(()=>{const d=arrivee.data;const carbAvec=coutCarburant(d.km);const peage=d.prixPeage??0;const totalAvec=Math.round((carbAvec+peage)*10)/10;const sans=d.sansPeage;const carbSans=sans?coutCarburant(sans.km):null;return <div className="rounded-lg border border-border bg-card p-3 space-y-2 text-sm"><p className="font-bold text-primary">Mon départ → {mission?.client_nom}</p><div className="flex flex-wrap items-center justify-between gap-1 border-l-4 border-primary pl-2.5"><span><strong>{peage>0?'Avec péage':'Trajet conseillé'}</strong> · {d.km} km · {d.minutes} min</span><span className="font-bold">≈ {eur(totalAvec)} €</span></div><p className="text-xs text-muted-foreground pl-3.5">Carburant ≈ {eur(carbAvec)} €{peage>0?` + Péage ≈ ${eur(peage)} € (${d.kmPeage??0} km)`:' · Sans péage'}</p>{sans&&peage>0&&carbSans!=null&&<><div className="flex flex-wrap items-center justify-between gap-1 border-l-4 border-muted-foreground/40 pl-2.5 pt-1"><span><strong>Sans péage</strong> · {sans.km} km · {sans.minutes} min</span><span className="font-bold">≈ {eur(carbSans)} €</span></div><p className="text-xs text-muted-foreground pl-3.5">{totalAvec>carbSans?`Économie ≈ ${eur(Math.round((totalAvec-carbSans)*10)/10)} €`:`Écart ≈ ${eur(Math.round((carbSans-totalAvec)*10)/10)} €`}{sans.minutes>d.minutes?` (+${sans.minutes-d.minutes} min)`:''}</p></>}</div>;})()}
 {(arrivee.error||arrivee.data?.indisponible)&&<p className="text-sm text-muted-foreground">Trajet routier indisponible pour le moment.</p>}
 {trajetInfo&&<p className="border-l-4 border-primary pl-3 font-semibold">{trajetInfo.nom} · ≈ {trajetInfo.km} km · {trajetInfo.minutes} min{trajetInfo.ancien?' · position ancienne':''}</p>}
 <section className="space-y-2"><h3 className="font-semibold">Collègues de cette tournée</h3>{collegues.error&&<p className="text-sm text-muted-foreground">Positions indisponibles.</p>}{!collegues.data?.length&&<p className="text-sm text-muted-foreground">Aucun collègue ne partage sa position actuellement.</p>}{collegues.data?.map(c=><div key={c.technicien_id} className="border-b border-border py-3 flex flex-wrap justify-between gap-2"><Button variant="ghost" className="h-auto text-left" onClick={()=>void choisirCarte(`tech:${c.technicien_id}`)}><span><strong>{c.nom}</strong><span className="block text-xs">{positionMissionAncienne(c.updated_at,maintenant)?'Position ancienne · ':''}{new Date(c.updated_at).toLocaleTimeString('fr-FR')}</span></span></Button><Button variant="outline" asChild><a href={wazeLien('',null,c.lat,c.lng)} target="_blank" rel="noreferrer"><Navigation/>Rejoindre</a></Button></div>)}</section>
 <p role="status" className="text-xs text-muted-foreground">{geo?(partageConfirme?'Position partagée avec les collègues de cette tournée.':'Localisation et confirmation du partage en cours…'):'Partage de position désactivé.'} Le téléphone peut interrompre le suivi lorsque l’application est fermée.</p>
 </div></div>
 <section aria-label="Mes chantiers de la semaine" className="rounded-xl border border-border bg-card p-3 sm:p-4 space-y-3">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold text-lg">Mes autres chantiers</h2><Button variant="outline" onClick={()=>setCarteGrande(true)}><Maximize2/>Carte en grand</Button></div>
  <div className="flex items-center justify-between gap-2 rounded-lg bg-secondary/40 p-1"><Button size="icon" variant="ghost" aria-label="Semaine précédente" onClick={()=>modifierSemaine(-7)}><ChevronLeft/></Button><button type="button" className="min-w-0 flex-1 truncate text-center text-sm font-bold" onClick={()=>{setJoursOuverts({});void navigate({search:prev=>({...prev,semaine:''})});}}>{lundi===lundiMissionTerrain(maintenant)?'Cette semaine':`Semaine du ${new Date(`${lundi}T12:00:00Z`).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}`}</button><Button size="icon" variant="ghost" aria-label="Semaine suivante" onClick={()=>modifierSemaine(7)}><ChevronRight/></Button></div>
  <label className="relative block"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><input aria-label="Rechercher un chantier" placeholder="Nom, adresse, ville ou opérateur…" value={filtres.q} onChange={e=>void navigate({search:prev=>({...prev,q:e.target.value}),replace:true})} className="w-full rounded-md border border-border bg-background py-2.5 pl-9 pr-3"/></label>
  {filtres.q.trim()?<div className="space-y-2"><div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Résultats · {recherche.length}</h3><Button size="sm" variant="ghost" onClick={()=>void navigate({search:prev=>({...prev,q:''}),replace:true})}>Effacer la recherche</Button></div><p className="text-xs text-muted-foreground">Recherche dans tous vos chantiers affectés, toutes dates confondues.</p>{recherche.length?recherche.map(m=><MissionRdvCard key={m.id} rdv={m} actif={mission?.id===m.id} onSelect={()=>ouvrirDossier(m.id)}/>):<p>Aucun chantier trouvé.</p>}</div>:<>
   <div role="tablist" aria-label="État des chantiers" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">{ONGLETS_MISSION.map(o=>{const info=ONGLETS_INFO[o],actif=o===onglet;return <button key={o} type="button" role="tab" aria-selected={actif} onClick={()=>void navigate({search:prev=>({...prev,onglet:o}),replace:true})} className={`flex min-h-12 items-center justify-between gap-2 rounded-lg border-2 px-3 py-2 text-left text-sm font-bold transition ${actif?info.actif:info.repos}`}><span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className={`size-3 shrink-0 rounded-full ${actif?'bg-white':info.point}`}/><span className="truncate">{info.label}</span></span><span className="shrink-0 tabular-nums">{compteOnglets[o]}</span></button>;})}</div>
   <div className="space-y-2">{semaineJours.filter(j=>j.items.some(dansOnglet)||j.jour===jourMissionTerrain(maintenant)).map(j=><div key={j.jour} className="rounded-lg border border-border overflow-hidden"><button type="button" aria-expanded={jourOuvert(j.jour)} aria-controls={`jour-${j.jour}`} onClick={()=>setJoursOuverts(prev=>({...prev,[j.jour]:!jourOuvert(j.jour)}))} className="w-full flex items-center justify-between gap-3 bg-secondary/40 p-3 text-left"><span className="font-bold capitalize">{nomJour(j.jour)}</span><span className="flex items-center gap-2 text-sm">{j.items.filter(dansOnglet).length} chantier(s){!jourOuvert(j.jour)?<ChevronRight className="size-4"/>:<ChevronDown className="size-4"/>}</span></button><div id={`jour-${j.jour}`} hidden={!jourOuvert(j.jour)} className="p-2 space-y-2">{j.items.some(dansOnglet)?j.items.filter(dansOnglet).map(m=><MissionRdvCard key={m.id} rdv={m} actif={mission?.id===m.id} onSelect={()=>ouvrirDossier(m.id)}/>):<p className="p-2 text-sm text-muted-foreground">Aucun chantier « {ONGLETS_INFO[onglet].label} » ce jour-là.</p>}</div></div>)}</div>
   {horsSemaine.length>0&&<details open={semaineOnglet.length===0} className="border-t border-border pt-3"><summary className="cursor-pointer text-sm font-semibold">Autres semaines · {horsSemaine.length}</summary><div className="mt-3 space-y-2">{horsSemaine.map(m=><MissionRdvCard key={m.id} rdv={m} actif={mission?.id===m.id} onSelect={()=>ouvrirDossier(m.id)}/>)}</div></details>}
  </>}
 </section>
 {carteGrande&&<div role="dialog" aria-modal="true" aria-label="Carte de ma tournée" className="fixed inset-0 z-[1800] bg-background p-3"><header className="flex justify-between items-center gap-2 mb-3"><h2 className="font-bold">Carte de ma tournée</h2><Button variant="ghost" size="icon" aria-label="Fermer la carte" onClick={()=>setCarteGrande(false)}><X/></Button></header>{carte}{trajetInfo&&<p className="py-2 font-semibold">{trajetInfo.nom} · ≈ {trajetInfo.km} km · {trajetInfo.minutes} min{trajetInfo.ancien?' · position ancienne':''}</p>}</div>}
 <Dialog open={replanification} onOpenChange={v=>{if(!busy)setReplanification(v);}}><DialogContent><DialogHeader><DialogTitle>Dossier à replanifier</DialogTitle></DialogHeader><p className="text-sm text-muted-foreground">L’intervention n’a pas pu être terminée. Le dossier reste ouvert et ses photos sont conservées. Le bureau devra définir une nouvelle date.</p><label className="text-sm font-semibold">Motif de replanification<textarea aria-label="Motif de replanification" rows={3} maxLength={1000} value={motifReplanification} onChange={e=>setMotifReplanification(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-background p-3" placeholder="Ex. client absent, accès impossible…"/></label>{erreur&&<p role="alert" className="text-sm text-destructive">{erreur}</p>}<Button disabled={busy||!motifReplanification.trim()} onClick={()=>void action('replanifier')}>{busy?'Enregistrement…':'Confirmer la replanification'}</Button><Button variant="outline" disabled={busy} onClick={()=>setReplanification(false)}>Annuler</Button></DialogContent></Dialog>
 {photos&&mission&&<MissionPhotos token={token} session={session} rdv={mission} onClose={()=>setPhotos(false)}/>}{pv&&mission&&<MissionPv token={token} session={session} id={mission.id} onClose={()=>setPv(false)}/>}
 </>}
 </div></main>;
}
