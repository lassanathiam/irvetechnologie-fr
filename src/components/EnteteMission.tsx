import { Clock3, MapPin, Phone, Navigation } from 'lucide-react';
import { Button } from './ui/button';
import { InterventionBadge } from './InterventionChantier';
import { ReseauClientBadge } from './ReseauClientBadge';
import { TriphaseBadge } from './TriphaseBadge';
import { creneauTexte } from '@/lib/creneau';
import { styleStatut } from '@/lib/planning-styles';
import { statutAffiche } from '@/lib/echec-chantier';
import { telLien, wazeLien } from '@/lib/contact-client';
const departement=(cp:string|null)=>cp?.match(/\b(\d{2})\d{3}\b/)?.[1];
type Rdv={demarre_at?:string|null;termine_at?:string|null;client_nom:string;client_telephone:string|null;adresse:string;cp_ville:string|null;date_debut:string;creneau_fin?:string|null;statut:string;titre:string;technicien:string|null;type?:string|null;nature_dossier?:string|null;phase_installation?:string|null;reseau_client?:string|null;lat:number|null;lng:number|null;tournee_ordre?:number|null};
export function EnteteMission({rdv}:{rdv:Rdv}) { return (
              <div className="bg-mission-header p-5 text-mission-on-header dark:bg-mission-header-dark sm:p-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                  <div className="min-w-0">
                    <span className="inline-flex rounded-md bg-mission-date-tint/20 px-2 py-1 text-xs font-semibold text-mission-date-label">{styleStatut(statutAffiche(rdv)).label}</span>
                    {(rdv as { tournee_ordre?: number | null }).tournee_ordre != null && (
                      <span className="ml-2 inline-flex rounded-md bg-mission-done/25 px-2 py-1 text-xs font-bold text-mission-done-label">
                        Tournée · Étape {(rdv as { tournee_ordre?: number | null }).tournee_ordre}
                      </span>
                    )}
                    <InterventionBadge rdv={rdv} />
                    <div className="mt-2"><TriphaseBadge phase={rdv.phase_installation} /></div>
                    <div className="mt-2 flex min-w-0 items-center gap-2">{departement(rdv.cp_ville) && <span className="shrink-0 rounded-lg bg-mission-department px-2.5 py-1 text-2xl font-extrabold text-mission-header">{departement(rdv.cp_ville)}</span>}<h2 className="min-w-0 truncate text-xl font-bold">{rdv.client_nom}</h2></div>
                    <div className="mt-3 flex items-center gap-3 rounded-xl bg-mission-date px-4 py-3 text-mission-on-header"><Clock3 className="h-8 w-8 shrink-0" /><div className="min-w-0"><p className="text-2xl font-extrabold leading-tight sm:text-3xl">{creneauTexte(rdv.date_debut, rdv.creneau_fin, true)}</p><p className="text-base font-bold capitalize">{new Date(rdv.date_debut).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}{rdv.technicien ? ` · ${rdv.technicien.split(" ")[0]}` : ""}</p></div></div>
                    <p className="mt-1 text-sm text-mission-caption">{rdv.titre}</p>
                    <ReseauClientBadge nom={rdv.reseau_client} />
                    <p className="mt-1 text-sm text-mission-address">{rdv.adresse}{rdv.cp_ville ? `, ${rdv.cp_ville}` : ""}</p>
                  </div>
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-mission-icon"><MapPin className="h-6 w-6 text-mission-caption" /></div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {telLien(rdv.client_telephone) ? <Button asChild className="h-12 bg-mission-call text-base font-bold text-mission-on-header hover:bg-mission-call-hover"><a href={telLien(rdv.client_telephone) ?? undefined}><Phone /> Appeler</a></Button> : <Button variant="secondary" className="h-12" disabled><Phone /> Appeler</Button>}
                  <Button asChild variant="secondary" className="h-12"><a href={wazeLien(rdv.adresse, rdv.cp_ville, rdv.lat, rdv.lng)} target="_blank" rel="noreferrer"><Navigation /> Itinéraire</a></Button>
                </div>
              </div>);}
