import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { etatIntervention, grilleMois, jourParis, moisVoisin, rdvParJour, type InterventionAgenda } from "@/lib/agenda-partenaire";
import { nomReseauClient } from "@/lib/reseau-client";

type Rdv = InterventionAgenda & { id: string; client_nom: string; adresse: string; cp_ville?: string | null; reseau_client?: string | null };
// Mêmes couleurs que les onglets d'avancement : bleu à faire, jaune en cours, rouge problème, vert terminé.
const ETATS = {
  planifie: { nom: "Planifié", point: "bg-sky-500", texte: "text-sky-700" },
  encours: { nom: "En cours", point: "bg-amber-400", texte: "text-amber-700" },
  partiel: { nom: "Partiellement réalisé", point: "bg-orange-500", texte: "text-orange-700" },
  probleme: { nom: "Problème / pause", point: "bg-red-500", texte: "text-red-700" },
  termine: { nom: "Terminé", point: "bg-emerald-500", texte: "text-emerald-700" },
} as const;
const heure = (d: Rdv) => new Date(d.demarre_at ?? d.date_debut).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
const jourLong = (jour: string) => new Date(`${jour}T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

/** Calendrier du mois : survol d'une date = aperçu de ses rendez-vous ; clic = liste complète du jour sous le calendrier. */
export function CalendrierAgendaPartenaire({ dossiers, technicien, mois, onMois, token }: { dossiers: Rdv[]; technicien: string; mois: string; onMois: (date: string) => void; token: string }) {
  const [choisi, setChoisi] = useState<string | null>(null);
  const aujourdhui = jourParis(new Date().toISOString());
  const jours = rdvParJour(dossiers, technicien);
  const semaines = grilleMois(mois);
  const titre = new Date(`${mois.slice(0, 7)}-01T12:00:00Z`).toLocaleDateString("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" });
  const duJour = choisi ? jours.get(choisi) ?? [] : [];
  const bouton = "grid h-11 w-11 place-items-center rounded-lg border border-border bg-background hover:border-primary hover:text-primary";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Mois précédent" className={bouton} onClick={() => onMois(moisVoisin(mois, -1))}><ChevronLeft className="h-5 w-5" /></button>
          <p className="min-w-36 text-center text-base font-bold capitalize" aria-live="polite">{titre}</p>
          <button type="button" aria-label="Mois suivant" className={bouton} onClick={() => onMois(moisVoisin(mois, 1))}><ChevronRight className="h-5 w-5" /></button>
        </div>
        <button type="button" className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm font-semibold hover:border-primary hover:text-primary" onClick={() => { onMois(aujourdhui); setChoisi(aujourdhui); }}>Aujourd’hui</button>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Légende des couleurs">
        {Object.values(ETATS).map((e) => <li key={e.nom} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${e.point}`} />{e.nom}</li>)}
      </ul>
      <div role="grid" aria-label={`Calendrier ${titre}`} className="rounded-xl border border-border">
        <div role="row" className="grid grid-cols-7 border-b border-border bg-muted/50 text-center text-xs font-semibold text-muted-foreground">
          {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((j) => <span role="columnheader" key={j} className="py-2">{j}</span>)}
        </div>
        {semaines.map((semaine, s) => (
          <div role="row" key={semaine[0]?.jour ?? s} className="grid grid-cols-7">
            {semaine.map(({ jour, dansMois }, c) => {
              const liste = jours.get(jour) ?? [];
              return (
                <div role="gridcell" key={jour} className="group relative border-b border-r border-border last:border-r-0">
                  <button
                    type="button"
                    aria-pressed={choisi === jour}
                    aria-label={`${jourLong(jour)} : ${liste.length ? `${liste.length} rendez-vous` : "aucun rendez-vous"}`}
                    onClick={() => setChoisi(choisi === jour ? null : jour)}
                    className={`flex min-h-16 w-full flex-col items-center gap-1 p-1.5 text-sm sm:min-h-20 sm:items-start ${dansMois ? "" : "opacity-40"} ${choisi === jour ? "bg-primary/15 ring-2 ring-inset ring-primary" : liste.length ? "hover:bg-primary/5" : ""}`}
                  >
                    <span className={`grid h-7 w-7 place-items-center rounded-full font-semibold ${jour === aujourdhui ? "bg-primary text-primary-foreground" : ""}`}>{Number(jour.slice(8))}</span>
                    {liste.length > 0 && (
                      <span className="flex flex-wrap items-center justify-center gap-0.5 sm:justify-start">
                        {liste.slice(0, 4).map((d) => <span key={d.id} className={`h-2 w-2 rounded-full ${ETATS[etatIntervention(d)].point}`} />)}
                        <span className="ml-0.5 text-[11px] font-bold text-muted-foreground">{liste.length}</span>
                      </span>
                    )}
                  </button>
                  {liste.length > 0 && (
                    <div role="tooltip" className={`pointer-events-none invisible absolute top-full z-30 w-64 rounded-xl border border-border bg-card p-3 text-left opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${c >= 4 ? "right-0" : "left-0"}`}>
                      <p className="text-sm font-bold capitalize">{jourLong(jour)}</p>
                      <ul className="mt-2 space-y-1.5">
                        {liste.slice(0, 6).map((d) => (
                          <li key={d.id} className="flex items-start gap-2 text-xs">
                            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${ETATS[etatIntervention(d)].point}`} />
                            <span className="min-w-0 break-words"><span className="font-semibold">{heure(d)} · {d.client_nom}</span><br /><span className="text-muted-foreground">{d.cp_ville || d.adresse}</span></span>
                          </li>
                        ))}
                      </ul>
                      {liste.length > 6 && <p className="mt-1.5 text-xs text-muted-foreground">+ {liste.length - 6} autre(s)</p>}
                      <p className="mt-2 text-xs font-semibold text-primary">Cliquez sur la date pour afficher les rendez-vous</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {choisi && (
        <section aria-label="Rendez-vous du jour choisi" className="rounded-xl border border-primary/40 bg-primary/5 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold capitalize">{jourLong(choisi)} · {duJour.length} rendez-vous</h3>
            <button type="button" className="min-h-11 text-sm font-semibold text-primary" onClick={() => setChoisi(null)}>Fermer</button>
          </div>
          {!duJour.length ? <p className="text-sm text-muted-foreground">Aucun rendez-vous ce jour-là.</p> : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {duJour.map((d) => {
                const e = ETATS[etatIntervention(d)];
                return (
                  <li key={d.id} className="min-w-0 rounded-lg border border-border bg-card p-3 space-y-1">
                    <p className="font-semibold">{heure(d)} · {d.client_nom}</p>
                    <p className="text-sm text-muted-foreground break-words">{[d.adresse, d.cp_ville].filter(Boolean).join(", ")}</p>
                    <p className="text-sm">{nomReseauClient(d.reseau_client) || "Opérateur à préciser"}{d.technicien ? ` · ${d.technicien}` : ""}</p>
                    <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${e.texte}`}><span className={`h-2.5 w-2.5 rounded-full ${e.point}`} />{e.nom}</p>
                    <div><Link to="/partenaire/$token" params={{ token }} search={{ rubrique: "suivi", dossier: d.id }} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Consulter ce chantier →</Link></div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
