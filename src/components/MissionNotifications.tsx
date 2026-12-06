import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { notificationsMission, lireNotificationsTechnicien } from '@/lib/mission-terrain.functions';

export function MissionNotifications({token,session,onSelect}:{token:string;session:string;onSelect:(id:string)=>void}) {
  const [ouvert,setOuvert]=useState(false);
  const lire=useServerFn(notificationsMission),marquer=useServerFn(lireNotificationsTechnicien),qc=useQueryClient();
  const q=useQuery({queryKey:['mission-notifications',token,session],queryFn:()=>lire({data:{token,session}}),refetchInterval:30_000,retry:false});
  const mutation=useMutation({mutationFn:(ids:string[])=>marquer({data:{token,session,ids}}),onSuccess:()=>qc.invalidateQueries({queryKey:['mission-notifications',token]})});
  const liste=q.data??[],nonLues=liste.filter(n=>!n.lu_at);
  return <>
    <Button size="icon" variant="ghost" aria-label={`Notifications et historique${nonLues.length?` (${nonLues.length} non lues)`:''}`} onClick={()=>setOuvert(true)} className="relative"><Bell/>{nonLues.length>0&&<span className="absolute -top-1 -right-1 rounded-full bg-primary px-1 text-xs text-primary-foreground">{nonLues.length}</span>}</Button>
    <Dialog open={ouvert} onOpenChange={setOuvert}><DialogContent className="pro-shell max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Notifications et historique</DialogTitle></DialogHeader>
      <p className="text-xs text-muted-foreground">Affectations, dates et actions enregistrées sur vos chantiers. Les 200 événements les plus récents sont affichés ici. L’historique détaillé commence à l’activation de cette fonctionnalité ; les anciens dossiers indiquent seulement leur état actuel.</p>
      {nonLues.length>0&&<Button variant="outline" disabled={mutation.isPending} onClick={()=>mutation.mutate(nonLues.map(n=>n.id))}><CheckCheck/>Tout marquer comme lu</Button>}
      {(q.error||mutation.error)&&<p role="alert" className="text-destructive">{q.error?.message??mutation.error?.message}</p>}
      {q.isPending?<p>Chargement de l’historique…</p>:!liste.length?<p>Aucune notification pour le moment.</p>:<ul className="space-y-2">{liste.map(n=><li key={n.id}><Button variant="ghost" className={`h-auto w-full whitespace-normal border border-border p-3 text-left ${!n.lu_at?'bg-primary/10':''}`} onClick={()=>{mutation.mutate([n.id]);onSelect(n.rendezvous_id);setOuvert(false);}}><span className="w-full"><strong className="block">{n.titre}</strong><span className="block text-sm text-muted-foreground">{n.message}</span><time className="block text-xs text-muted-foreground" dateTime={n.created_at}>{new Date(n.created_at).toLocaleString('fr-FR',{timeZone:'Europe/Paris'})}</time></span></Button></li>)}</ul>}
    </DialogContent></Dialog>
  </>;
}