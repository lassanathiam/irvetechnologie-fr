import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, CheckCircle2, FileCheck2, LocateFixed, LogOut, Maximize2, Navigation, Pause, Phone, Play, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { InterventionsMap, type MapMarker } from '@/components/InterventionsMap';
import { MissionPhotos } from '@/components/MissionPhotos';
import { MissionPv } from '@/components/MissionPv';
import { MissionAdresse } from '@/components/MissionAdresse';
import { etatAccesMission, ouvrirMission, lireMission, quitterMission, actionMission, lireColleguesMission, partagerPositionMission } from '@/lib/mission-terrain.functions';
import { classerMissionsTerrain, joursMissionTerrain, missionsCartographiables, positionMissionAncienne } from '@/lib/mission-terrain';
import { trajetEntreDeuxPoints } from '@/lib/routing.functions';
import { minutesTravaillees } from '@/lib/planning-terrain';
import { telLien, wazeLien } from '@/lib/contact-client';
import { libelleTypeChantier, styleStatut } from '@/lib/planning-styles';
import { estChantierTriphase } from '@/lib/chantier-phase';
export const Route=createFileRoute('/mission/$token')({head:()=>({meta:[{title:'Mission chantier — Borne de l’Ouest'},{name:'description',content:'Missions affectées, photos, PV et carte de votre tournée IRVE.'},{property:'og:title',content:'Mission chantier — Borne de l’Ouest'},{property:'og:description',content:'Espace privé du technicien invité.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex,nofollow'}]}),component:MissionPage});
function MissionPage(){
 const {token}=Route.useParams(),qc=useQueryClient();
 const etat=useServerFn(etatAccesMission),ouvrir=useServerFn(ouvrirMission),lire=useServerFn(lireMission),quitter=useServerFn(quitterMission),agir=useServerFn(actionMission),colleguesFn=useServerFn(lireColleguesMission),partager=useServerFn(partagerPositionMission),trajet=useServerFn(trajetEntreDeuxPoints);
 const [session,setSession]=useState<string|null>(null),[hydrate,setHydrate]=useState(false),[pin,setPin]=useState(''),[confirmation,setConfirmation]=useState(''),[erreur,setErreur]=useState<string|null>(null),[busy,setBusy]=useState(false),[active,setActive]=useState<string|null>(null),[onglet,setOnglet]=useState<'proches'|'a_venir'|'retard'|'pause_probleme'|'termines'>('proches'),[photos,setPhotos]=useState(false),[pv,setPv]=useState(false),[carteGrande,setCarteGrande]=useState(false),[geo,setGeo]=useState(false),[position,setPosition]=useState<{lat:number;lng:number}|null>(null),[observations,setObservations]=useState(''),[metrage,setMetrage]=useState(''),[maintenant,setMaintenant]=useState(Date.now()),[trajetInfo,setTrajetInfo]=useState<{nom:string;km:number;minutes:number;ancien:boolean}|null>(null);
 const dernierePosition=useRef(0);
 useEffect(()=>{setSession(localStorage.getItem(`mission-session-${token}`));setHydrate(true);},[token]);
 const e=useQuery({queryKey:['mission-acces',token],queryFn:()=>etat({data:{token}}),retry:false});
 const q=useQuery({queryKey:['mission-terrain',token,session],queryFn:()=>{if(!session)throw new Error('Code requis.');return lire({data:{token,session}});},enabled:hydrate&&Boolean(session),refetchInterval:30_000,retry:false});
 const toutes=q.data?.missions??[];
 const estTermine=(m:typeof toutes[number])=>Boolean(m.termine_at)||['termine','realise'].includes(m.statut);
 const ouvertes=toutes.filter(m=>!estTermine(m)&&m.statut!=='annule');
 const groupes=classerMissionsTerrain(toutes,maintenant);
 const libelleJours=joursMissionTerrain(toutes,maintenant).map(jour=>new Date(`${jour}T12:00:00Z`).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'long',day:'numeric',month:'short'})).join(' et ');
 const listeOnglet=groupes[onglet];
 const aujourdHui=new Date(maintenant).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'});
 const mission=toutes.find(m=>m.id===active)??listeOnglet[0]??null;
 const missionTerminee=mission?estTermine(mission):false;
 const tour=mission?.tournee_id??null;
 const base=q.data?.base??null;
 const arrivee=useQuery({queryKey:['mission-depart',token,mission?.id,base?.lat,base?.lng,mission?.lat,mission?.lng],queryFn:()=>{
  if(!base||mission?.lat==null||mission.lng==null)throw new Error('Trajet indisponible.');
  return trajet({data:{from:{lat:base.lat,lng:base.lng},to:{lat:Number(mission.lat),lng:Number(mission.lng)}}});
 },enabled:Boolean(session&&base&&mission?.lat!=null&&mission?.lng!=null&&!q.error),staleTime:300_000,retry:false});
 const collegues=useQuery({queryKey:['mission-collegues',token,tour],queryFn:()=>{if(!session||!tour)throw new Error('Tournée indisponible.');return colleguesFn({data:{token,session,tournee_id:tour}});},enabled:Boolean(session&&tour&&q.data&&!q.error),refetchInterval:30_000,retry:false});
 useEffect(()=>{const t=setInterval(()=>setMaintenant(Date.now()),30_000);return()=>clearInterval(t);},[]);
 useEffect(()=>{setObservations(mission?.retour_observations??'');setMetrage(mission?.metrage_reel_m==null?'':String(mission.metrage_reel_m));},[mission?.id]);
 useEffect(()=>{
  if(!geo||!session||!tour)return;
  if(!navigator.geolocation){setGeo(false);setErreur('Localisation non disponible sur cet appareil.');return;}
  let arrete=false;
  const watch=navigator.geolocation.watchPosition(p=>{
   if(arrete)return;const pos={lat:p.coords.latitude,lng:p.coords.longitude};setPosition(pos);
   if(Date.now()-dernierePosition.current<20_000)return;dernierePosition.current=Date.now();
   void partager({data:{token,session,tournee_id:tour,position:pos}}).catch(e=>{setErreur(e instanceof Error?e.message:'Partage indisponible.');setGeo(false);});
  },()=>{setErreur('Localisation refusée ou indisponible.');setGeo(false);},{enableHighAccuracy:true,maximumAge:15_000,timeout:20_000});
  return()=>{arrete=true;navigator.geolocation.clearWatch(watch);void partager({data:{token,session,tournee_id:tour,position:null}}).catch(()=>{});};
 },[geo,session,tour,token,partager]);
 useEffect(()=>{if(q.error){setGeo(false);setSession(null);localStorage.removeItem(`mission-session-${token}`);}},[q.error,token]);
 async function connexion(){if(!e.data?.code_defini&&pin!==confirmation){setErreur('Les deux codes sont différents.');return;}setBusy(true);setErreur(null);try{const res=await ouvrir({data:{token,pin}});localStorage.setItem(`mission-session-${token}`,res.session);setSession(res.session);setPin('');setConfirmation('');}catch(e){setErreur(e instanceof Error?e.message:'Connexion impossible.');}finally{setBusy(false);}}
 async function action(a:'commencer'|'suspendre'|'cloturer'){
  if(!session||!mission)return;if(a==='cloturer'&&!window.confirm('Confirmer la clôture de ce chantier ?'))return;
  setBusy(true);setErreur(null);
  try{const fini=mission;await agir({data:{token,session,id:fini.id,action:a,observations,metrage:metrage.trim()?Number(metrage.replace(',','.')):null}});
   if(a==='cloturer'){
    const suivants=ouvertes.filter(m=>m.id!==fini.id&&m.tournee_id===fini.tournee_id&&(m.tournee_ordre??0)>(fini.tournee_ordre??0));
    const suivant=suivants.sort((a,b)=>(a.tournee_ordre??0)-(b.tournee_ordre??0))[0]??ouvertes.find(m=>m.id!==fini.id&&new Date(m.date_debut).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})===aujourdHui);
    setActive(suivant?.id??null);toast.success(suivant?`Chantier suivant : ${suivant.client_nom}`:'Chantier clôturé.');
    const depart=position??(fini.lat!=null&&fini.lng!=null?{lat:Number(fini.lat),lng:Number(fini.lng)}:null);
    if(suivant&&depart&&suivant.lat!=null&&suivant.lng!=null){const r=await trajet({data:{from:depart,to:{lat:Number(suivant.lat),lng:Number(suivant.lng)}}});if(!r.indisponible)setTrajetInfo({nom:suivant.client_nom,km:r.km,minutes:r.minutes,ancien:false});}
   }
   await qc.invalidateQueries({queryKey:['mission-terrain',token]});
  }catch(e){setErreur(e instanceof Error?e.message:'Action impossible.');}finally{setBusy(false);}
 }
 const localisees=missionsCartographiables(toutes);
 const markers:MapMarker[]=[...localisees.map(m=>({id:m.id,lat:Number(m.lat),lng:Number(m.lng),label:m.client_nom,sub:[libelleTypeChantier(m.type,m.nature_dossier),m.adresse,m.cp_ville].filter(Boolean).join(' · '),statut:m.statut,probleme:Boolean(m.probleme),triphase:estChantierTriphase(m),date:m.date_debut})),...(collegues.data??[]).map(c=>({id:`tech:${c.technicien_id}`,lat:c.lat,lng:c.lng,label:c.nom,sub:`${positionMissionAncienne(c.updated_at,maintenant)?'Position ancienne · ':''}${new Date(c.updated_at).toLocaleTimeString('fr-FR')}`,statut:'en_cours'}))];
 async function choisirCarte(id:string){if(!id.startsWith('tech:')){setActive(id);setCarteGrande(false);return;}const c=collegues.data?.find(c=>`tech:${c.technicien_id}`===id);if(!c)return;
  let from=position;if(!from){try{from=await new Promise<{lat:number;lng:number}>((ok,ko)=>navigator.geolocation.getCurrentPosition(p=>ok({lat:p.coords.latitude,lng:p.coords.longitude}),ko,{timeout:15000}));}catch{setErreur('Autorisez la localisation pour calculer le trajet vers votre collègue.');return;}}
  const r=await trajet({data:{from,to:{lat:c.lat,lng:c.lng}}});if(r.indisponible){setErreur('Calcul routier indisponible.');return;}setTrajetInfo({nom:c.nom,km:r.km,minutes:r.minutes,ancien:positionMissionAncienne(c.updated_at)});
 }
 const minutes=mission?minutesTravaillees(mission,maintenant):null;
 const retard=mission&&!mission.demarre_at&&new Date(mission.date_debut).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'})===aujourdHui?Math.floor((maintenant-new Date(mission.date_debut).getTime())/60_000):0;
 const stMission=mission?styleStatut(mission.statut):null;
 const carte=<InterventionsMap markers={markers} activeId={mission?.id} onSelect={id=>void choisirCarte(id)} height={carteGrande?Math.max(300,window.innerHeight-200):380} positionLive={position} bases={base?[{lat:base.lat,lng:base.lng,label:`${q.data?.nom??'Moi'} · ${base.adresse}`}]:[]} routeCoords={arrivee.data&&!arrivee.data.indisponible?arrivee.data.coords:null} routeLabel={arrivee.data&&!arrivee.data.indisponible?`Départ → chantier · ${arrivee.data.km} km · ${arrivee.data.minutes} min`:undefined} scrollWheelZoom={carteGrande}/>;
 return <main className="min-h-screen bg-background text-foreground"><div className="mx-auto max-w-6xl px-4 py-4 space-y-4">
 <header className="flex items-center justify-between gap-3 border-b border-border pb-4"><div className="flex items-center gap-3 min-w-0"><BrandLogo className="h-12 w-12"/><div><h1 className="font-bold text-xl">Mission chantier</h1><p className="text-sm text-primary font-semibold">{q.data?.nom??e.data?.nom??'Borne de l’Ouest'}</p></div></div><div className="flex gap-1"><ThemeToggle/>{session&&<Button variant="ghost" size="icon" aria-label="Déconnexion terrain" onClick={async()=>{setGeo(false);try{await quitter({data:{token,session}});}catch{}localStorage.removeItem(`mission-session-${token}`);setSession(null);qc.removeQueries({queryKey:['mission-terrain',token]});qc.removeQueries({queryKey:['mission-collegues',token]});}}><LogOut/></Button>}</div></header>
 {(erreur||e.error||q.error)&&<p role="alert" className="text-destructive border border-destructive rounded-md p-3">{erreur??e.error?.message??q.error?.message}</p>}
 {!hydrate||e.isPending?<p>Chargement…</p>:!session&&!e.error?<form className="max-w-md mx-auto space-y-4 py-8" onSubmit={ev=>{ev.preventDefault();void connexion();}}><h2 className="text-lg font-bold">{e.data?.code_defini?'Votre code personnel':'Créer votre code personnel'}</h2><label className="block text-sm">Code à six chiffres<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} pattern="[0-9]{6}" aria-label="Code personnel" value={pin} onChange={ev=>setPin(ev.target.value.replace(/\D/g,''))} className="w-full mt-2 border border-border bg-background rounded-md p-3"/></label>{!e.data?.code_defini&&<label className="block text-sm">Confirmer le code<input type="password" inputMode="numeric" maxLength={6} aria-label="Confirmer le code" value={confirmation} onChange={ev=>setConfirmation(ev.target.value.replace(/\D/g,''))} className="w-full mt-2 border border-border bg-background rounded-md p-3"/></label>}<Button disabled={busy||pin.length!==6} className="w-full">{busy?'Ouverture…':'Ouvrir mes missions'}</Button></form>:null}
 {session&&q.isPending&&<p>Chargement de vos missions…</p>}
 {session&&q.data&&!q.error&&<MissionAdresse token={token} session={session} adresse={base?.adresse??null}/>}
 {session&&q.data&&!q.error&&base&&<><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{groupes.proches.length} chantier(s) · {libelleJours}</p><Button variant="outline" onClick={()=>setCarteGrande(true)}><Maximize2/>Carte en grand</Button></div>
 <div className="grid lg:grid-cols-2 gap-5"><div className="space-y-4">
 {mission&&stMission?<article className={`rounded-xl border border-l-4 p-4 space-y-3 ${stMission.fond} ${stMission.bordureGauche}`}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h2 className="text-2xl font-bold break-words">{mission.client_nom}</h2><div className="mt-1.5 flex flex-wrap items-center gap-1.5"><span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stMission.badge}`}><span className={`size-2 rounded-full ${stMission.point}`}/>{stMission.label}</span><span className="rounded-full border border-border bg-background/80 px-2.5 py-0.5 text-xs font-medium">{libelleTypeChantier(mission.type,mission.nature_dossier)}</span>{estChantierTriphase(mission)&&<span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-xs font-bold text-slate-950">TRI</span>}</div></div><span className="rounded-md bg-background/80 px-2 py-1 text-xs font-bold text-primary shrink-0">Étape {mission.tournee_ordre??1}</span></div><p className="font-semibold capitalize">{new Date(mission.date_debut).toLocaleString('fr-FR',{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}</p>{mission.designation&&<p className="text-sm text-muted-foreground">{mission.designation}</p>}<p className="text-sm font-medium">{mission.adresse}{mission.cp_ville?`, ${mission.cp_ville}`:''}</p>
 <div className="flex flex-wrap gap-2">{mission.client_telephone&&<Button variant="outline" asChild><a href={telLien(mission.client_telephone)??undefined}><Phone/>Appeler</a></Button>}<Button variant="outline" asChild><a href={wazeLien(mission.adresse,mission.cp_ville,mission.lat==null?null:Number(mission.lat),mission.lng==null?null:Number(mission.lng))} target="_blank" rel="noreferrer"><Navigation/>Itinéraire</a></Button></div>
 {mission.notes&&<p className="whitespace-pre-line text-sm border-t border-border pt-3">{mission.notes}</p>}
 <details className="border-t border-border pt-3"><summary className="cursor-pointer font-semibold">Matériel et préparation</summary><p className="text-sm mt-2">{[mission.puissance_borne,mission.phase_installation,mission.type_pose].filter(Boolean).join(' · ')||'À vérifier sur la fiche chantier'}</p>{Array.isArray(mission.materiel_fourni)&&mission.materiel_fourni.map((m,i)=><p key={i} className="text-sm">{typeof m==='string'?m:typeof m==='object'&&m&&'designation'in m?String(m.designation):JSON.stringify(m)}</p>)}</details>
 {retard>=15&&<p className="text-destructive font-semibold">Rendez-vous prévu depuis {retard} min</p>}
 {mission.probleme&&<p className="font-semibold text-destructive">Problème signalé{mission.probleme_note?` : ${mission.probleme_note}`:''}</p>}
 {mission.statut==='en_pause'&&<p className="font-semibold text-primary">Partiellement réalisé · temps arrêté</p>}{minutes!=null&&<p className="text-sm">Temps travaillé : {Math.floor(minutes/60)} h {Math.floor(minutes%60)} min</p>}
 <div className="flex flex-wrap gap-2">{!missionTerminee&&(mission.statut!=='en_cours'?<Button disabled={busy} onClick={()=>void action('commencer')}><Play/>{mission.demarre_at?'Reprendre les travaux':'Commencer le chantier'}</Button>:<Button variant="outline" disabled={busy} onClick={()=>void action('suspendre')}><Pause/>Travaux partiellement réalisés</Button>)}<Button variant="outline" onClick={()=>setPhotos(true)}><Camera/>Photos</Button><Button variant="outline" onClick={()=>setPv(true)}><FileCheck2/>PV</Button></div>
 {!missionTerminee&&mission.demarre_at&&<><label className="block text-sm">Observations<textarea rows={3} value={observations} onChange={e=>setObservations(e.target.value)} className="mt-1 w-full border border-border rounded-md bg-background p-2"/></label><label className="block text-sm">Câble réellement posé (m)<input inputMode="decimal" value={metrage} onChange={e=>setMetrage(e.target.value)} className="mt-1 w-full border border-border rounded-md bg-background p-2"/></label><Button disabled={busy} onClick={()=>void action('cloturer')}><CheckCircle2/>Clôturer le chantier</Button></>}
 </article>:<p className="py-8 text-muted-foreground">Aucun chantier dans cette sélection.</p>}
 <section className="space-y-3">
 <h2 className="font-bold">{{proches:libelleJours,a_venir:'Plus tard',retard:'En retard',pause_probleme:'Partiellement réalisés / Problèmes',termines:'Terminés'}[onglet]} ({listeOnglet.length})</h2>
 <details className="border-y border-border py-3" onToggle={ev=>{if(!ev.currentTarget.open){setOnglet('proches');setActive(null);}}}>
 <summary className="cursor-pointer font-semibold">Autres chantiers ({groupes.a_venir.length+groupes.retard.length+groupes.pause_probleme.length+groupes.termines.length})</summary>
 <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrer mes chantiers">
   {([{cle:'proches',nom:libelleJours},{cle:'a_venir',nom:'Plus tard'},{cle:'retard',nom:'En retard'},{cle:'pause_probleme',nom:'Partiellement réalisés / Problèmes'},{cle:'termines',nom:'Terminés'}] as const).map(({cle,nom})=><Button key={cle} type="button" size="sm" className="h-auto min-h-9 max-w-full whitespace-normal" variant={onglet===cle?'default':'outline'} role="tab" aria-selected={onglet===cle} onClick={()=>{setOnglet(cle);setActive(null);}}>{nom} ({groupes[cle].length})</Button>)}
 </div></details>
 {!listeOnglet.length?<p className="py-3 text-sm text-muted-foreground">Aucun chantier dans cette catégorie.</p>:<div className="space-y-2">{listeOnglet.map(m=>{const st=styleStatut(m.statut);const actif=mission?.id===m.id;return <Button variant="ghost" key={m.id} type="button" onClick={()=>setActive(m.id)} className={`block h-auto w-full whitespace-normal rounded-xl border border-l-4 p-3 text-left transition ${st.fond} ${st.bordureGauche} ${actif?'ring-2 ring-primary':''}`}><span className="flex flex-wrap items-center justify-between gap-2"><strong className="break-words text-base">{m.client_nom}</strong><span className="flex items-center gap-1">{m.probleme&&<span className="rounded-full bg-destructive px-2 py-0.5 text-[11px] font-bold text-destructive-foreground">Problème</span>}<span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${st.badge}`}><span className={`size-1.5 rounded-full ${st.point}`}/>{st.label}</span></span></span><span className="mt-1 block text-xs font-medium">{new Date(m.date_debut).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})} · {libelleTypeChantier(m.type,m.nature_dossier)}</span><span className="mt-0.5 block text-xs text-muted-foreground">{m.cp_ville??m.adresse}</span></Button>;})}</div>}
 </section>
 </div><div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">Ma tournée</h2><Button variant={geo?'default':'outline'} disabled={!tour} onClick={()=>setGeo(v=>!v)}><LocateFixed/>{geo?'Arrêter le partage':'Partager ma position'}</Button></div>{carte}
 <p className="text-sm font-semibold">{localisees.length} chantier(s) localisé(s) sur {toutes.length} affecté(s)</p>
 {localisees.length<toutes.length&&<details className="border-y border-border py-2"><summary className="cursor-pointer text-sm font-semibold">Adresse à localiser ({toutes.length-localisees.length})</summary>{toutes.filter(m=>!localisees.some(l=>l.id===m.id)).map(m=><Button key={m.id} variant="ghost" className="block h-auto w-full whitespace-normal text-left" onClick={()=>setActive(m.id)}><strong>{m.client_nom}</strong><span className="block text-xs text-muted-foreground">{m.adresse} {m.cp_ville}</span></Button>)}</details>}
 <div className="flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-blue-600"/>Planifié</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-violet-500"/>En cours</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-amber-500"/>En pause</span><span className="inline-flex items-center gap-1.5"><span className="text-red-600 font-bold leading-none">▲</span>Problématique</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-teal-600"/>Terminé</span></div>
 {arrivee.isFetching&&<p className="text-sm text-muted-foreground">Calcul du trajet depuis mon adresse…</p>}
 {arrivee.data&&!arrivee.data.indisponible&&<p className="border-l-4 border-primary pl-3 font-semibold">Mon départ → {mission?.client_nom} · ≈ {arrivee.data.km} km · {arrivee.data.minutes} min</p>}
 {(arrivee.error||arrivee.data?.indisponible)&&<p className="text-sm text-muted-foreground">Trajet routier indisponible pour le moment.</p>}
 {trajetInfo&&<p className="border-l-4 border-primary pl-3 font-semibold">{trajetInfo.nom} · ≈ {trajetInfo.km} km · {trajetInfo.minutes} min{trajetInfo.ancien?' · position ancienne':''}</p>}
 <section className="space-y-2"><h3 className="font-semibold">Collègues de cette tournée</h3>{collegues.error&&<p className="text-sm text-muted-foreground">Positions indisponibles.</p>}{!collegues.data?.length&&<p className="text-sm text-muted-foreground">Aucun collègue ne partage sa position actuellement.</p>}{collegues.data?.map(c=><div key={c.technicien_id} className="border-b border-border py-3 flex flex-wrap justify-between gap-2"><Button variant="ghost" className="h-auto text-left" onClick={()=>void choisirCarte(`tech:${c.technicien_id}`)}><span><strong>{c.nom}</strong><span className="block text-xs">{positionMissionAncienne(c.updated_at,maintenant)?'Position ancienne · ':''}{new Date(c.updated_at).toLocaleTimeString('fr-FR')}</span></span></Button><Button variant="outline" asChild><a href={wazeLien('',null,c.lat,c.lng)} target="_blank" rel="noreferrer"><Navigation/>Rejoindre</a></Button></div>)}</section>
 <p className="text-xs text-muted-foreground">{geo?'Position partagée pendant l’activité de l’application.':'Partage de position désactivé.'} Le téléphone peut interrompre le suivi lorsque l’application est fermée.</p>
 </div></div>
 {carteGrande&&<div role="dialog" aria-modal="true" aria-label="Carte de ma tournée" className="fixed inset-0 z-[1800] bg-background p-3"><header className="flex justify-between items-center gap-2 mb-3"><h2 className="font-bold">Carte de ma tournée</h2><Button variant="ghost" size="icon" aria-label="Fermer la carte" onClick={()=>setCarteGrande(false)}><X/></Button></header>{carte}{trajetInfo&&<p className="py-2 font-semibold">{trajetInfo.nom} · ≈ {trajetInfo.km} km · {trajetInfo.minutes} min{trajetInfo.ancien?' · position ancienne':''}</p>}</div>}
 {photos&&mission&&<MissionPhotos token={token} session={session} rdv={mission} onClose={()=>setPhotos(false)}/>}{pv&&mission&&<MissionPv token={token} session={session} id={mission.id} onClose={()=>setPv(false)}/>}
 </>}
 </div></main>;
}
