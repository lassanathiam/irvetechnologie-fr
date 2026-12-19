import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, X } from 'lucide-react';
import { toast } from 'sonner';
import { lirePvMission, enregistrerPvMission, envoyerPvClientMission } from '@/lib/mission-terrain.functions';
import { PartagerLienRapport } from './PartagerLienRapport';
import { lienClientPv } from '@/lib/lien-pv';
import { useEnvoiConfirme } from '@/lib/confirm-envoi';
import { normaliserStructure, pvPourReseau } from '@/lib/rapport-modeles';
import { SignaturePad } from '@/components/SignaturePad';
import { TelechargerPv } from '@/components/TelechargerPv';
import { Button } from '@/components/ui/button';
type Valeurs=Record<string,string|boolean|null>;
export function MissionPv({token,session,id,onClose}:{token:string;session:string;id:string;onClose:()=>void}) {
 const lire=useServerFn(lirePvMission),save=useServerFn(enregistrerPvMission),qc=useQueryClient();
 const envoyer=useEnvoiConfirme(envoyerPvClientMission,'Confirmer l’envoi du PV au client ?');
 const [choix,setChoix]=useState<string>('');
 const q=useQuery({queryKey:['mission-pv',token,id,choix],queryFn:()=>lire({data:{token,session,id,...(choix?{modele_id:choix}:{})}})});
 const [valeurs,setValeurs]=useState<Valeurs>({}),[sigC,setSigC]=useState<string|null>(null),[sigT,setSigT]=useState<string|null>(null),[nom,setNom]=useState(''),[busy,setBusy]=useState(false);
 const structure=q.data?.modele?normaliserStructure(q.data.modele.structure):null;
 async function sauvegarder(){
  const modele=q.data?.modele;if(!modele)throw new Error('Choisissez le PV avant de l’envoyer.');
  const resultat=await save({data:{token,session,id,modele_id:modele.id,valeurs,signature_client:sigC,signature_technicien:sigT,signataire_nom:nom}});
  await qc.invalidateQueries({queryKey:['mission-pv',token,id]});
  return resultat;
 }
 useEffect(()=>{
  const d=q.data;if(!d)return;
  setNom(d.rempli?.signataire_nom??d.client);setSigC(d.rempli?.signature_client??null);setSigT(d.rempli?.signature_technicien??null);
  if(d.rempli && d.rempli.modele_id===d.modele?.id){setValeurs(d.rempli.valeurs as Valeurs);return;}
  const s=d.modele?normaliserStructure(d.modele.structure):null;
  const auto:Record<string,string>={client_nom:d.client,adresse:[d.adresse,d.cp_ville].filter(Boolean).join(', '),technicien:d.technicien??'',date:new Date().toLocaleDateString('fr-FR'),entreprise:'IRVE Technologie',ville:d.cp_ville??''};
  const initial:Valeurs={};for(const section of s?.sections??[])for(const c of section.champs)if(c.auto&&c.type!=='case'&&c.type!=='ouinon')initial[c.id]=auto[c.auto]??null;
  setValeurs(initial);
 },[q.data]);
 return <div role="dialog" aria-modal="true" aria-label="PV de la mission" className="fixed inset-0 z-[2000] overflow-y-auto bg-background/95 p-3">
  <div className="mx-auto max-w-3xl py-3 space-y-4"><header className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">PV · {q.data?.client??'Chantier'}</h2><Button variant="ghost" size="icon" aria-label="Fermer le PV" onClick={onClose}><X/></Button></header>
  {q.isPending&&<p>Chargement du PV…</p>}{q.error&&<p role="alert" className="text-destructive">{q.error.message}</p>}
  {q.data&&!pvPourReseau(q.data.reseau_client)&&<label className="block text-sm font-semibold">Choisir le PV pour ce chantier<select className="mt-1 min-h-12 w-full rounded-md border border-border bg-background p-2" value={q.data.modele?.id??''} disabled={Boolean(q.data.rempli?.signature_client||q.data.rempli?.signature_technicien)} onChange={e=>setChoix(e.target.value)}><option value="">— Choisir un PV —</option>{q.data.modeles.map(m=><option key={m.id} value={m.id}>{m.nom}</option>)}</select><span className="block mt-1 text-sm text-muted-foreground">Opérateur : {q.data.reseau_client||'non renseigné'}. Le choix sera conservé en enregistrant le PV.</span></label>}
  {!q.isPending&&!q.error&&!structure&&<p>{q.data&&pvPourReseau(q.data.reseau_client)?.kind==='crm'?'Retour à compléter dans le portail de l’opérateur.':'Aucun modèle de PV disponible pour ce chantier.'}</p>}
  {structure&&q.data?.modele&&<><h3 className="font-semibold text-primary">{q.data.modele.nom}</h3>
   <p className="text-sm text-muted-foreground">Le client ne peut pas signer sur place ? Envoyez-lui le lien par SMS ou email pour qu’il signe à distance.</p>
   <PartagerLienRapport nom={nom||q.data.client} telephone={q.data.telephone} email={q.data.email??''} equipeClient={q.data.equipe_client} signatureDemandee={!sigC} obtenirLien={async()=>{const r=await sauvegarder();return lienClientPv('https://irvetechnologie.fr',r.public_token,sigC);}} envoyerEmail={async destinataire=>{await sauvegarder();await envoyer({data:{token,session,id,destinataire}});}}/>
   {structure.sections.map((s,i)=><section key={i} className="space-y-3 border-t border-border pt-3"><h3 className="font-bold">{s.titre}</h3><div className="grid gap-3 sm:grid-cols-2">{s.champs.map(c=><label key={c.id} className="text-sm flex flex-col gap-1">{c.label}
    {c.type==='case'?<input type="checkbox" aria-label={c.label} checked={valeurs[c.id]===true} onChange={e=>setValeurs(v=>({...v,[c.id]:e.target.checked}))} className="h-5 w-5"/>:c.type==='ouinon'?<select value={String(valeurs[c.id]??'')} onChange={e=>setValeurs(v=>({...v,[c.id]:e.target.value||null}))} className="border border-border rounded-md bg-background p-2"><option value="">Non renseigné</option><option value="Oui">Oui</option><option value="Non">Non</option></select>:c.type==='zone'?<textarea rows={3} value={String(valeurs[c.id]??'')} onChange={e=>setValeurs(v=>({...v,[c.id]:e.target.value}))} className="border border-border rounded-md bg-background p-2"/>:<input value={String(valeurs[c.id]??'')} onChange={e=>setValeurs(v=>({...v,[c.id]:e.target.value}))} className="border border-border rounded-md bg-background p-2"/>}
   </label>)}</div></section>)}
   <label className="block text-sm">Nom du signataire<input value={nom} onChange={e=>setNom(e.target.value)} className="w-full mt-1 border border-border rounded-md bg-background p-2"/></label>
   <div className="grid gap-4 sm:grid-cols-2"><SignaturePad label="Signature technicien" value={sigT} onChange={setSigT}/><SignaturePad label="Signature client" value={sigC} onChange={setSigC}/></div>
   <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={async()=>{const modele=q.data?.modele;if(!modele)return;setBusy(true);try{await save({data:{token,session,id,modele_id:modele.id,valeurs,signature_client:sigC,signature_technicien:sigT,signataire_nom:nom}});await qc.invalidateQueries({queryKey:['mission-pv',token,id]});toast.success('PV enregistré.');}catch(e){toast.error(e instanceof Error?e.message:'Enregistrement impossible.');}finally{setBusy(false);}}}><Save/>Enregistrer le PV</Button>
   <TelechargerPv structure={structure} valeurs={valeurs} signatureClient={sigC} signatureTechnicien={sigT} signataireNom={nom} technicien={q.data.technicien} donneur={q.data.modele.donneur_ordre} nom={`PV-${q.data.client}`} logo={q.data.modele.logo_data}/></div>
  </>}
 </div></div>;
}
