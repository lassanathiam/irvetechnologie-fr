import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Download, FileText, Inbox } from 'lucide-react';
import { Button } from './ui/button';
import { listeTransmissionsEquipe, lienTransmissionEquipe, traiterTransmissionEquipe } from '@/lib/transmissions-partenaires.functions';
import { TRANSMISSION_STATUTS } from '@/lib/transmissions-partenaires';

export function TransmissionsPartenairesEquipe() {
 const lire=useServerFn(listeTransmissionsEquipe),lien=useServerFn(lienTransmissionEquipe),traiter=useServerFn(traiterTransmissionEquipe),qc=useQueryClient();
 const q=useQuery({queryKey:['transmissions-partenaires-equipe'],queryFn:()=>lire()});
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function marquer(id:string,statut:'traite'|'refuse') {
  const reponse=window.prompt(statut==='traite'?'Précisez ce qui a été fait (ex. planning intégré après contrôle). Cette action ne modifie aucun rendez-vous.':'Indiquez la correction demandée au partenaire.');
  if(!reponse) return; setBusy(true);setError('');
  try {await traiter({data:{id,statut,reponse}});await qc.invalidateQueries({queryKey:['transmissions-partenaires-equipe']});}catch(e){setError(e instanceof Error?e.message:'Traitement impossible.');}finally{setBusy(false);}
 }
 return <section className="space-y-3 rounded-2xl border border-border bg-card p-5"><h2 className="flex items-center gap-2 text-lg font-bold"><Inbox className="size-5 text-primary"/>Documents reçus des partenaires</h2><p className="text-sm text-muted-foreground">Chaque document confié à IRVE est lu automatiquement à son arrivée : un planning crée ses rendez-vous, une fiche est rangée sur son chantier. « Lire le document » affiche l’original et ce qui a été fait.</p>{error && <p role="alert" className="text-destructive">{error}</p>}{q.error && <p role="alert" className="text-destructive">{q.error.message}</p>}{q.isLoading?<p>Chargement…</p>:!q.data?.length?<p className="text-sm text-muted-foreground">Aucun document reçu.</p>:q.data.map(t=><article key={t.id} className="space-y-2 rounded-xl border border-border p-4"><div className="flex flex-wrap justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{t.partenaires?.nom} — {t.nom}</p><p className="text-xs text-muted-foreground">{t.nature==='planning'?'Planning':'Fiche technique'} · {t.mode_integration==='direct'?'Création par le partenaire':'Intégration par IRVE'} · {t.rendezvous?.client_nom ?? 'Plusieurs chantiers'} · {new Date(t.created_at).toLocaleDateString('fr-FR')}</p></div><span className="text-sm text-primary">{TRANSMISSION_STATUTS[t.statut as keyof typeof TRANSMISSION_STATUTS]}</span></div>{t.commentaire && <p className="whitespace-pre-wrap text-sm">{t.commentaire}</p>}{t.reponse && <p className="text-sm text-muted-foreground">Réponse : {t.reponse}</p>}<div className="flex flex-wrap gap-2"><Button size="sm" asChild><Link to="/documents-recus/$id" params={{id:t.id}}><FileText/>Lire le document</Link></Button><Button variant="outline" size="sm" onClick={()=>void lien({data:{id:t.id}}).then(url=>window.location.assign(url)).catch(e=>setError(e instanceof Error?e.message:'Téléchargement impossible.'))}><Download/>Télécharger l’original</Button>{t.statut==='en_attente' && <><Button variant="outline" size="sm" asChild><Link to="/planning">Ouvrir le Planning</Link></Button><Button size="sm" disabled={busy} onClick={()=>void marquer(t.id,'traite')}>Marquer comme traité</Button><Button variant="ghost" size="sm" disabled={busy} onClick={()=>void marquer(t.id,'refuse')}>Demander une correction</Button></>}</div></article>)}</section>;
}
