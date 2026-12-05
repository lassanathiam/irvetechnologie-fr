import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { MISSION_BLUE_CONTROL } from './DetailsMissionButton';
import { NatureInterventionField } from './InterventionChantier';
import { TriphasePreparation } from './TriphaseBadge';
import PreAttachementRetour from './PreAttachementRetour';
import { MATERIEL_RECUPERE, modifierReponseMateriel, reponseMateriel } from '@/lib/chantier-intervention';
import { normaliserArticlesRetour, type MaintenanceType } from '@/lib/pre-attachement';
import { enregistrerDossierMission, ressourcesDossierMission, lireMission } from '@/lib/mission-terrain.functions';
import type { SaisieDossierMission } from '@/lib/mission-dossier';

type Mission = Awaited<ReturnType<typeof lireMission>>['missions'][number];
export function MissionDossier({token,session,rdv,termine,onDirtyChange}:{token:string;session:string;rdv:Mission;termine:boolean;onDirtyChange:(dirty:boolean)=>void}) {
  const ressources=useServerFn(ressourcesDossierMission),save=useServerFn(enregistrerDossierMission),qc=useQueryClient();
  const q=useQuery({queryKey:['mission-dossier',token,session,rdv.id],queryFn:()=>ressources({data:{token,session,id:rdv.id}}),retry:false});
  const [saisie,setSaisie]=useState<SaisieDossierMission>(()=>({
    nature_dossier:rdv.nature_dossier as SaisieDossierMission['nature_dossier'],
    checklist_materiel:rdv.checklist_materiel as Record<string,boolean>??{},
    metrage_reel_m:rdv.metrage_reel_m,retour_observations:rdv.retour_observations??'',
    retour_delestage:rdv.retour_delestage,retour_repartiteur:rdv.retour_repartiteur,
    probleme:rdv.probleme,probleme_note:rdv.probleme_note,
    maintenance_type:rdv.maintenance_type as MaintenanceType|null,retour_articles:normaliserArticlesRetour(rdv.retour_articles),
  }));
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false);
  const maintenance=rdv.type==='maintenance';
  const [cable,setCable]=useState(!maintenance||Number(rdv.metrage_reel_m)>0);
  useEffect(()=>{onDirtyChange(dirty);return()=>onDirtyChange(false);},[dirty,onDirtyChange]);
  useEffect(()=>{if(!dirty)return;const avertir=(e:BeforeUnloadEvent)=>e.preventDefault();window.addEventListener('beforeunload',avertir);return()=>window.removeEventListener('beforeunload',avertir);},[dirty]);
  function modifier(patch:SaisieDossierMission){setSaisie(v=>({...v,...patch}));setDirty(true);}
  async function enregistrer(){
    if(maintenance&&cable&&(!(Number(saisie.metrage_reel_m)>0)||!saisie.retour_observations?.trim())){toast.error('Indiquez le métrage et les travaux de câble réalisés.');return;}
    setBusy(true);
    try{await save({data:{token,session,id:rdv.id,updated_at:rdv.updated_at,saisie}});setDirty(false);await qc.invalidateQueries({queryKey:['mission-terrain',token]});toast.success('Dossier enregistré dans le Planning.');}
    catch(e){toast.error(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false);}
  }
  const checklist=saisie.checklist_materiel??{};
  const oui=MATERIEL_RECUPERE.filter(([k])=>reponseMateriel(checklist,k)==='oui').length;
  return <div className="space-y-4 border-t border-border pt-4">
    <details className="border-b border-border pb-3"><summary className="cursor-pointer font-bold">Détails de l’intervention</summary>
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">{[
        ['Intervention',rdv.titre],['Affecté à',rdv.technicien],['Donneur d’ordre',rdv.partenaire],['Client / réseau',rdv.reseau_client],
        ['Téléphone',rdv.client_telephone],['E-mail',rdv.client_email],['Travaux prévus',rdv.designation],['Puissance',rdv.puissance_borne],
        ['Raccordement',rdv.phase_installation],['Pose',rdv.type_pose],['Métrage prévu',rdv.metrage_m==null?null:`${rdv.metrage_m} m`],
      ].filter(([,v])=>v).map(([label,v])=><div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words font-medium">{v}</dd></div>)}</dl>
      {rdv.notes&&<p className="mt-3 whitespace-pre-wrap break-words text-sm">{rdv.notes}</p>}
    </details>
    <details className="border-b border-border pb-3"><summary className="cursor-pointer font-bold">Fiches et documents du chantier ({q.data?.documents.length??0})</summary>
      {q.isPending&&<p className="py-2 text-sm">Chargement…</p>}
      {q.error&&<div role="alert" className="py-2 text-sm text-destructive">{q.error.message}<Button variant="outline" size="sm" onClick={()=>void q.refetch()}>Réessayer</Button></div>}
      {q.data&&!q.data.documents.length&&<p className="py-2 text-sm text-muted-foreground">Aucune fiche jointe.</p>}
      {q.data?.documents.map(f=><div key={f.id} className="py-2"><Button variant="outline" asChild disabled={!f.url} className={`h-auto min-h-11 max-w-full justify-start whitespace-normal break-all text-left font-semibold ${MISSION_BLUE_CONTROL}`}>{f.url?<a href={f.url} target="_blank" rel="noreferrer"><Download/>{f.nom}</a>:<span>{f.nom} · indisponible</span>}</Button>{f.resume&&<p className="mt-2 whitespace-pre-wrap text-sm">{f.resume}</p>}</div>)}
    </details>
    <fieldset disabled={termine||busy} className="min-w-0 space-y-4">
      <NatureInterventionField value={saisie.nature_dossier} disabled={termine||busy} onChange={v=>modifier({nature_dossier:v as SaisieDossierMission['nature_dossier']})}/>
      <TriphasePreparation phase={rdv.phase_installation}/>
      <details className="border-y border-border py-3"><summary className="cursor-pointer font-bold">Matériel récupéré au dépôt / fournisseur · {oui}/{MATERIEL_RECUPERE.length}</summary>
        {Array.isArray(rdv.materiel_fourni)&&rdv.materiel_fourni.length>0&&<p className="my-3 text-sm text-muted-foreground">Prévu : {rdv.materiel_fourni.map(m=>{if(typeof m==='string')return m;const item=m as {libelle?:string;designation?:string;quantite?:number}|null;return `${item?.quantite??1} × ${item?.libelle??item?.designation??'matériel'}`;}).join(' · ')}</p>}
        <div className="divide-y divide-border">{MATERIEL_RECUPERE.map(([k,label])=><div key={k} role="group" aria-label={`${label} récupéré ?`} className="flex flex-wrap items-center justify-between gap-2 py-3"><span className="text-sm font-semibold">{label}</span><div className="flex gap-1">{([['oui','Oui'],['non','Non'],['inconnu','À vérifier']] as const).map(([v,texte])=><Button key={v} size="sm" variant={reponseMateriel(checklist,k)===v?'default':'outline'} aria-pressed={reponseMateriel(checklist,k)===v} onClick={()=>modifier({checklist_materiel:modifierReponseMateriel(checklist,k,v)})}>{texte}</Button>)}</div></div>)}</div>
      </details>
      <details className="border-y border-border py-3"><summary className="cursor-pointer font-bold">À facturer — à cocher sur place · {saisie.retour_articles?.length??0} article(s)</summary>
        {q.isPending&&<p className="py-2 text-sm">Chargement du bordereau…</p>}
        {q.error&&<p role="alert" className="py-2 text-sm text-destructive">{q.error.message}</p>}
        <PreAttachementRetour catalogueFourni={q.data?.catalogue??[]} maintenance={maintenance} puissanceBorne={rdv.puissance_borne} partenaire={rdv.partenaire} maintenanceType={saisie.maintenance_type??null} onMaintenanceTypeChange={v=>modifier({maintenance_type:v})} articles={saisie.retour_articles??[]} onArticlesChange={v=>modifier({retour_articles:v})}/>
        {/ensio|nco/i.test(rdv.partenaire??'')&&<label className="mt-3 flex gap-2 text-sm font-semibold"><input type="checkbox" checked={saisie.retour_repartiteur??false} onChange={e=>modifier({retour_repartiteur:e.target.checked})}/>Répartiteur / tableau secondaire posé (65 €)</label>}
      </details>
      <details className="border-y border-border py-3"><summary className="cursor-pointer font-bold">Retour de travaux</summary><div className="mt-3 space-y-3">
        {maintenance&&<label className="flex gap-2 text-sm"><input type="checkbox" checked={cable} onChange={e=>{setCable(e.target.checked);if(!e.target.checked)modifier({metrage_reel_m:0});}}/>Câble tiré ou remplacé</label>}
        {cable&&<label className="block text-sm">Câble réellement posé (m) · forfait {Number(rdv.metrage_inclus_m)||(/ensio|nco/i.test(rdv.partenaire??'')?15:0)} m<input aria-label="Câble réellement posé (m)" type="number" min="0" max="10000" step="0.1" inputMode="decimal" value={saisie.metrage_reel_m??''} onChange={e=>modifier({metrage_reel_m:e.target.value===''?null:Number(e.target.value)})} className="mt-1 w-full rounded-md border border-border bg-background p-2"/></label>}
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={saisie.retour_delestage??false} onChange={e=>modifier({retour_delestage:e.target.checked})}/>Délestage installé et testé</label>
        <label className="block text-sm">Observations<textarea aria-label="Observations" rows={3} value={saisie.retour_observations??''} onChange={e=>modifier({retour_observations:e.target.value})} className="mt-1 w-full rounded-md border border-border bg-background p-2"/></label>
        <label className="flex gap-2 text-sm font-semibold text-destructive"><input type="checkbox" checked={saisie.probleme??false} onChange={e=>modifier({probleme:e.target.checked})}/>Chantier problématique</label>
        {saisie.probleme&&<label className="block text-sm">Problème rencontré<textarea aria-label="Problème rencontré" rows={2} value={saisie.probleme_note??''} onChange={e=>modifier({probleme_note:e.target.value})} className="mt-1 w-full rounded-md border border-border bg-background p-2"/></label>}
      </div></details>
    </fieldset>
    {!termine&&<Button className="w-full" disabled={!dirty||busy} onClick={()=>void enregistrer()}><Save/>{busy?'Enregistrement…':'Enregistrer le dossier'}</Button>}
  </div>;
}