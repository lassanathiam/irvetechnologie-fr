import { getRouteApi, Link } from '@tanstack/react-router';
import { filtrerAgenda, jourParis, etatIntervention, listerTechniciensAgenda, type InterventionAgenda } from '@/lib/agenda-partenaire';
import { nomReseauClient } from '@/lib/reseau-client';
import { ResponsableDossierPartenaire } from './ResponsableDossierPartenaire';
import { CalendrierAgendaPartenaire, ETATS_AGENDA } from './CalendrierAgendaPartenaire';
import { CalendarDays } from 'lucide-react';

type Dossier = InterventionAgenda & {id:string;client_nom:string;adresse:string;cp_ville?:string|null;reseau_client?:string|null;probleme_note?:string|null;echec_motif?:string|null;technicien_telephone?:string|null};
const ETATS = {termine:'Terminé',probleme:'Problème / pause',partiel:'Partiellement réalisé',encours:'En cours',planifie:'Planifié'};
export function AgendaPartenaire({dossiers,token}:{dossiers:Dossier[];token:string}) {
 const api=getRouteApi('/partenaire/$token'); const recherche=api.useSearch(); const navigate=api.useNavigate();
 const periode=['mois','tous'].includes(recherche.periode??'') ? recherche.periode! : 'semaine';
 const date=recherche.date_agenda || jourParis(new Date().toISOString());
 const etat=recherche.etat_agenda || 'demarres'; const technicien=recherche.technicien || '';
 const techniciens=listerTechniciensAgenda(dossiers);
 const visibles=filtrerAgenda(dossiers,{periode,date,etat,technicien});
 const changer=(valeurs:Record<string,string>)=>void navigate({search:prev=>({...prev,...valeurs})});
 return <section aria-label="Agenda des interventions" className="rounded-xl border border-border bg-card p-4 space-y-4">
  <div><h2 className="flex items-center gap-2 text-lg font-bold"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-100 text-indigo-700"><CalendarDays className="h-5 w-5"/></span>Agenda des interventions</h2><p className="text-sm text-muted-foreground">Survolez une date pour voir ses rendez-vous, cliquez dessus pour les afficher. Les chantiers démarrés sont placés à leur date réelle de démarrage.</p></div>
  <CalendrierAgendaPartenaire dossiers={dossiers} technicien={technicien} mois={date} onMois={d=>changer({date_agenda:d})} token={token}/>
  <h3 className="border-t border-border pt-4 font-bold">Liste par période</h3>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
   <label className="text-sm font-semibold">Période<select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3" value={periode} onChange={e=>changer({periode:e.target.value})}><option value="semaine">Semaine</option><option value="mois">Mois</option><option value="tous">Toutes les dates</option></select></label>
   <label className="text-sm font-semibold">{periode==='mois'?'Mois à consulter':'Date dans la semaine'}<input type={periode==='mois'?'month':'date'} disabled={periode==='tous'} className="mt-1 min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3" value={periode==='mois'?date.slice(0,7):date} onChange={e=>changer({date_agenda:periode==='mois'?`${e.target.value}-01`:e.target.value})}/></label>
   <label className="text-sm font-semibold">Technicien<select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3" value={technicien} onChange={e=>changer({technicien:e.target.value})}><option value="">Toute l’équipe</option>{techniciens.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
   <label className="text-sm font-semibold">Avancement<select className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3" value={etat} onChange={e=>changer({etat_agenda:e.target.value})}><option value="demarres">Chantiers démarrés</option><option value="tous">Tous les chantiers</option>{Object.entries(ETATS).map(([cle,nom])=><option key={cle} value={cle}>{nom}</option>)}</select></label>
  </div>
  <p className="text-sm font-semibold">{visibles.length} intervention{visibles.length>1?'s':''}{periode==='semaine'?' · du lundi au dimanche':''}</p>
  {!visibles.length?<p className="text-sm text-muted-foreground">Aucune intervention pour ces filtres. Choisissez « Toutes les dates » pour retrouver les dossiers plus anciens.</p>:<ul className="grid gap-3 sm:grid-cols-2">{visibles.map(d=><li key={d.id} className={`rounded-lg border border-border border-l-4 p-3 space-y-1 min-w-0 shadow-xs ${ETATS_AGENDA[etatIntervention(d)].bord}`}>
   <p className="font-semibold">{d.client_nom}</p><p className="text-sm text-primary font-semibold">{nomReseauClient(d.reseau_client)||'Opérateur à préciser'}</p>
   <ResponsableDossierPartenaire {...d} />
   <p className="text-sm text-muted-foreground">{d.cp_ville||d.adresse}</p>
   <p className="text-sm">{new Date(etat==='demarres'?d.demarre_at??d.date_debut:d.date_debut).toLocaleString('fr-FR',{timeZone:'Europe/Paris',dateStyle:'short',timeStyle:'short'})}</p>
   <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${ETATS_AGENDA[etatIntervention(d)].pastille}`}><span className={`h-2 w-2 rounded-full ${ETATS_AGENDA[etatIntervention(d)].point}`}/>{ETATS[etatIntervention(d)]}</p>
   {(d.probleme_note||d.echec_motif) && <p className="text-sm break-words">{d.probleme_note||d.echec_motif}</p>}
   <Link to="/partenaire/$token" params={{token}} search={{rubrique:'suivi',...(recherche.operateur?{operateur:recherche.operateur}:{}),...(d.technicien?{technicien:d.technicien}:{}),dossier:d.id}} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Consulter ce chantier →</Link>
  </li>)}</ul>}
 </section>;
}