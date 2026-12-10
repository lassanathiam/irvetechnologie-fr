import { Button } from './ui/button';
import { InterventionBadge } from './InterventionChantier';
import { ReseauClientBadge } from './ReseauClientBadge';
import { TriphaseBadge } from './TriphaseBadge';
import { creneauTexte } from '@/lib/creneau';
import { styleStatut } from '@/lib/planning-styles';
import { statutAffiche } from '@/lib/echec-chantier';

type RendezVous={client_nom:string;date_debut:string;creneau_fin:string|null;adresse:string;cp_ville:string|null;statut:string;technicien:string|null;reseau_client:string|null;nature_dossier:string|null;type:string;phase_installation:string|null;probleme:boolean;demarre_at?:string|null;termine_at?:string|null};
export function MissionRdvCard({rdv,actif,onSelect}:{rdv:RendezVous;actif:boolean;onSelect:()=>void}) {
  const st=styleStatut(statutAffiche(rdv)),date=new Date(rdv.date_debut);
  const departement=rdv.cp_ville?.match(/\b(\d{2})\d{3}\b/)?.[1];
  return <Button variant="ghost" aria-pressed={actif} onClick={onSelect} className={`h-auto w-full whitespace-normal rounded-lg border border-l-4 p-3 text-left ${st.fond} ${st.bordureGauche} ${actif?'ring-2 ring-primary':''}`}>
    <span className="flex w-full items-start gap-3">
      <span className="flex w-16 shrink-0 flex-col items-center rounded-md bg-foreground py-2 text-background"><span className="text-xs font-bold uppercase">{date.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',weekday:'short'})}</span><span className="text-2xl font-extrabold">{date.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',day:'numeric'})}</span><span className="text-xs">{date.toLocaleDateString('fr-FR',{timeZone:'Europe/Paris',month:'short'})}</span><span className="mt-1 text-xs font-bold">{creneauTexte(rdv.date_debut,rdv.creneau_fin,true)}</span></span>
      <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2">{departement&&<span className="rounded bg-neon-yellow px-1.5 py-0.5 font-extrabold text-premium-night">{departement}</span>}<strong className="break-words text-base">{rdv.client_nom}</strong></span><span className="block text-xs font-semibold text-primary">Affecté à {rdv.technicien}</span><span className="mt-1 flex flex-wrap gap-1"><ReseauClientBadge nom={rdv.reseau_client}/><InterventionBadge rdv={rdv}/><TriphaseBadge phase={rdv.phase_installation}/></span><span className="block break-words text-xs text-muted-foreground">{rdv.adresse} {rdv.cp_ville}</span><span className={`mt-2 inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${st.badge}`}>{st.label}</span>{rdv.probleme&&<span className="ml-2 text-xs font-bold text-destructive">Problématique</span>}</span>
    </span>
  </Button>;
}