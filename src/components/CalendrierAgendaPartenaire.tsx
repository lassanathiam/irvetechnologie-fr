import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { etatIntervention, grilleMois, jourParis, moisVoisin, rdvParJour, type InterventionAgenda } from "@/lib/agenda-partenaire";
import { nomReseauClient } from "@/lib/reseau-client";

type Rdv = InterventionAgenda & { id: string; client_nom: string; adresse: string; cp_ville?: string | null; reseau_client?: string | null };
// Mêmes couleurs que les onglets d'avancement : bleu à faire, jaune en cours, rouge problème, vert terminé.
export const ETATS_AGENDA = {
  planifie: { nom: "Planifié", point: "bg-sky-500", texte: "text-sky-700", pastille: "bg-sky-100 text-sky-800", bord: "border-l-sky-500", fond: "bg-sky-50" },
  encours: { nom: "En cours", point: "bg-amber-400", texte: "text-amber-700", pastille: "bg-amber-100 text-amber-900", bord: "border-l-amber-400", fond: "bg-amber-50" },
  partiel: { nom: "Partiellement réalisé", point: "bg-orange-500", texte: "text-orange-700", pastille: "bg-orange-100 text-orange-900", bord: "border-l-orange-500", fond: "bg-orange-50" },
  probleme: { nom: "Problème / pause", point: "bg-red-500", texte: "text-red-700", pastille: "bg-red-100 text-red-800", bord: "border-l-red-500", fond: "bg-red-50" },
  termine: { nom: "Terminé", point: "bg-emerald-500", texte: "text-emerald-700", pastille: "bg-emerald-100 text-emerald-800", bord: "border-l-emerald-500", fond: "bg-emerald-50" },
} as const;
const ETATS = ETATS_AGENDA;
type CleEtat = keyof typeof ETATS;
const CLES = Object.keys(ETATS) as CleEtat[];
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
  const bouton = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20 text-white hover:bg-white/35";
  const parEtat = (liste: Rdv[]) => CLES.map((cle) => ({ cle, nombre: liste.filter((d) => etatIntervention(d) === cle).length })).filter((e) => e.nombre > 0);
  const duMois = semaines.flat().filter((j) => j.dansMois).flatMap((j) => jours.get(j.jour) ?? []);

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-linear-to-r from-indigo-600 to-sky-600 p-3 text-white shadow-md sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Mois précédent" className={bouton} onClick={() => onMois(moisVoisin(mois, -1))}><ChevronLeft className="h-5 w-5" /></button>
            <p className="min-w-36 text-center text-lg font-extrabold capitalize" aria-live="polite">{titre}</p>
            <button type="button" aria-label="Mois suivant" className={bouton} onClick={() => onMois(moisVoisin(mois, 1))}><ChevronRight className="h-5 w-5" /></button>
          </div>
          <button type="button" className="min-h-11 rounded-full bg-white px-4 text-sm font-bold text-indigo-700 hover:bg-white/90" onClick={() => { onMois(aujourdhui); setChoisi(aujourdhui); }}>Aujourd’hui</button>
        </div>
        <p className="mt-2 text-sm font-semibold text-white/90">{duMois.length} rendez-vous ce mois-ci</p>
      </div>
      <ul className="flex flex-wrap gap-2 text-xs" aria-label="Légende des couleurs">
        {CLES.map((cle) => {
          const e = ETATS[cle];
          return <li key={cle} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${e.pastille}`}><span className={`h-2.5 w-2.5 rounded-full ${e.point}`} />{e.nom}<span className="font-extrabold">{duMois.filter((d) => etatIntervention(d) === cle).length}</span></li>;
        })}
      </ul>
      <div role="grid" aria-label={`Calendrier ${titre}`} className="overflow-visible rounded-xl border border-indigo-200 bg-card shadow-sm">
        <div role="row" className="grid grid-cols-7 rounded-t-xl border-b border-indigo-200 bg-indigo-50 text-center text-xs font-bold text-indigo-800">
          {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((j) => <span role="columnheader" key={j} className="py-2">{j}</span>)}
        </div>
        {semaines.map((semaine, s) => (
          <div role="row" key={semaine[0]?.jour ?? s} className="grid grid-cols-7">
            {semaine.map(({ jour, dansMois }, c) => {
              const liste = jours.get(jour) ?? [];
              return (
                <div role="gridcell" key={jour} className={`group relative border-r border-border last:border-r-0 ${s === semaines.length - 1 ? "" : "border-b"}`}>
                  <button
                    type="button"
                    aria-pressed={choisi === jour}
                    aria-label={`${jourLong(jour)} : ${liste.length ? `${liste.length} rendez-vous` : "aucun rendez-vous"}`}
                    onClick={() => setChoisi(choisi === jour ? null : jour)}
                    className={`${s === semaines.length - 1 ? (c === 0 ? "rounded-bl-[11px] " : c === 6 ? "rounded-br-[11px] " : "") : ""}flex min-h-16 w-full flex-col items-center gap-1 p-1.5 text-sm sm:min-h-20 sm:items-start ${dansMois ? "" : "opacity-40"} ${choisi === jour ? "bg-indigo-100 ring-2 ring-inset ring-indigo-500" : jour === aujourdhui ? "bg-indigo-50" : liste.length ? `${ETATS[etatIntervention(liste[0]!)].fond} hover:brightness-95` : ""}`}
                  >
                    <span className={`grid h-7 w-7 place-items-center rounded-full font-semibold ${jour === aujourdhui ? "bg-indigo-600 text-white shadow" : ""}`}>{Number(jour.slice(8))}</span>
                    {liste.length > 0 && (
                      <span className="flex flex-wrap items-center justify-center gap-1 sm:justify-start">
                        {parEtat(liste).map((e) => <span key={e.cle} className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-extrabold text-white ${ETATS[e.cle].point}`}>{e.nombre}</span>)}
                      </span>
                    )}
                  </button>
                  {liste.length > 0 && (
                    <div role="tooltip" className={`pointer-events-none invisible absolute top-full z-30 w-64 rounded-xl border border-indigo-200 border-t-4 border-t-indigo-500 bg-card p-3 text-left opacity-0 shadow-xl transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${c <= 1 ? "left-0" : c >= 5 ? "right-0" : "left-1/2 -translate-x-1/2"}`}>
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
                      <p className="mt-2 text-xs font-semibold text-indigo-700">Cliquez sur la date pour afficher les rendez-vous</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {choisi && (
        <section aria-label="Rendez-vous du jour choisi" className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold capitalize text-indigo-900">{jourLong(choisi)} · {duJour.length} rendez-vous</h3>
            <button type="button" className="min-h-11 text-sm font-semibold text-indigo-700" onClick={() => setChoisi(null)}>Fermer</button>
          </div>
          {!duJour.length ? <p className="text-sm text-muted-foreground">Aucun rendez-vous ce jour-là.</p> : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {duJour.map((d) => {
                const e = ETATS[etatIntervention(d)];
                return (
                  <li key={d.id} className={`min-w-0 rounded-lg border border-border border-l-4 bg-card p-3 space-y-1 shadow-xs ${e.bord}`}>
                    <p className="font-semibold">{heure(d)} · {d.client_nom}</p>
                    <p className="text-sm text-muted-foreground break-words">{[d.adresse, d.cp_ville].filter(Boolean).join(", ")}</p>
                    <p className="text-sm">{nomReseauClient(d.reseau_client) || "Opérateur à préciser"}{d.technicien ? ` · ${d.technicien}` : ""}</p>
                    <p className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${e.pastille}`}><span className={`h-2 w-2 rounded-full ${e.point}`} />{e.nom}</p>
                    <div><Link to="/partenaire/$token" params={{ token }} search={{ rubrique: "suivi", dossier: d.id }} className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700">Consulter ce chantier →</Link></div>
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
