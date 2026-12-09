import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Euro,
  Gauge,
  Loader2,
  MapPin,
  Maximize2,
  Receipt,
  Route as RouteIcon,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { ProShell } from "@/components/ProShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InterventionsMap, type MapMarker } from "@/components/InterventionsMap";
import { getDashboard, listRendezVous } from "@/lib/planning.functions";
import { basesTechniciens } from "@/lib/mission-terrain.functions";
import { euro } from "@/lib/company";
import { estAffectePlanning } from "@/lib/pilotage-planning";
import { creneauTexte } from "@/lib/creneau";
import {
  avancementJour,
  chantiersDuJour,
  compterParCategorie,
  compterParOperateur,
  compterParTechnicien,
  filtrerPeriodeControle,
  kmDuJour,
  prochainsParJour,
  departementChantier,
  nomEquipeUnifie,
  construireCarteNomsEquipe,
  dossiersControle,
  motifIncidentControle,
  type ConsultationControle,
  type ChantierControle,
  type PeriodeControle,
} from "@/lib/centre-controle";

export const Route = createFileRoute("/_authenticated/controle")({
  head: () => ({
    meta: [
      { title: "Centre de contrôle — Espace pro Borne de l'Ouest" },
      {
        name: "description",
        content:
          "Écran de pilotage : chantiers du jour, carte, avancée par catégorie, charge des équipes et opérateurs.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Centre de contrôle — Borne de l'Ouest" },
      {
        property: "og:description",
        content: "Une seule écran pour voir la journée : chantiers, carte, équipes et opérateurs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ControlePage,
});

const COULEUR_AFFECTE = "#16a34a";
const COULEUR_A_AFFECTER = "#f59e0b";

const dateLongue = (d: Date) =>
  d.toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });
const heure = (d: Date) => d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

const PERIODES: { id: PeriodeControle; label: string; libelle: string }[] = [
  { id: "jour", label: "Aujourd'hui", libelle: "aujourd'hui" },
  { id: "semaine", label: "7 prochains jours", libelle: "sur 7 jours" },
  { id: "mois", label: "Ce mois", libelle: "ce mois-ci" },
  { id: "tous", label: "Tous les actifs", libelle: "actifs" },
  { id: "dates", label: "Dates choisies", libelle: "sur les dates choisies" },
];

function ControlePage() {
  const fetchList = useServerFn(listRendezVous);
  const fetchDashboard = useServerFn(getDashboard);
  const fetchTechniciens = useServerFn(basesTechniciens);
  const basesTech = useQuery({ queryKey: ["bases-techniciens"], queryFn: () => fetchTechniciens(), refetchInterval: 30_000 });
  const list = useQuery({ queryKey: ["rendezvous"], queryFn: () => fetchList(), refetchInterval: 30_000 });
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => fetchDashboard() });
  const [maintenant, setMaintenant] = useState(() => new Date());
  const [carteGrande, setCarteGrande] = useState(false);
  const [periodeChoisie, setPeriodeChoisie] = useState<PeriodeControle | null>(null);
  const [plage, setPlage] = useState({ debut: "", fin: "" });
  const [joursOuverts, setJoursOuverts] = useState<Record<string, boolean>>({});
  const [toutesFactures, setToutesFactures] = useState(false);
  const [consultation,setConsultation] = useState<ConsultationControle|null>(null);

  useEffect(() => {
    const minute = window.setInterval(() => setMaintenant(new Date()), 30_000);
    return () => window.clearInterval(minute);
  }, []);

  // Les chantiers internes d'un partenaire ne sont pas le travail de l'entreprise : hors pilotage.
  const rows = (list.data ?? []).filter((r) => !r.interne_partenaire) as ChantierControle[];
  const duJour = useMemo(() => chantiersDuJour(rows, maintenant), [rows, maintenant]);
  const periode: PeriodeControle = periodeChoisie ?? (duJour.length > 0 ? "jour" : "semaine");
  const periodeInfo = PERIODES.find((p) => p.id === periode) ?? PERIODES[0]!;
  const selection = useMemo(
    () => filtrerPeriodeControle(rows, periode, maintenant, plage),
    [rows, periode, maintenant, plage],
  );
  const avancement = useMemo(() => avancementJour(selection), [selection]);
  const categories = useMemo(() => compterParCategorie(selection), [selection]);
  const equipes = useMemo(() => compterParTechnicien(selection, (basesTech.data ?? []).map(t => t.nom)), [selection, basesTech.data]);
  const operateurs = useMemo(() => compterParOperateur(selection), [selection]);
  const prochains = useMemo(() => prochainsParJour(rows, maintenant, 7), [rows, maintenant]);
  const nomsEquipe = useMemo(() => construireCarteNomsEquipe(rows.map((r) => r.technicien)), [rows]);
  const km = useMemo(() => kmDuJour(selection), [selection]);
  const statsFinances = dash.data?.stats;
  const facturesEnAttente = dash.data?.aEncaisser ?? [];

  const markers: MapMarker[] = useMemo(
    () =>
      selection
        .filter((r) => r.lat != null && r.lng != null)
        .map((r) => ({
          id: r.id,
          lat: Number(r.lat),
          lng: Number(r.lng),
          label: r.client_nom ?? "Chantier",
          sub: r.cp_ville ?? null,
          statut: r.statut,
          probleme: r.probleme ?? false,
          couleur: estAffectePlanning(r) ? COULEUR_AFFECTE : COULEUR_A_AFFECTER,
          date: `${creneauTexte(r.date_debut, null, true)}`,
          technicien: r.technicien ?? (r.mission_technicien_id ? "Technicien affecté" : null),
          trajet:
            r.distance_km != null
              ? `${Math.round(Number(r.distance_km))} km`
              : null,
        })),
    [selection],
  );

  if (list.isLoading) {
    return (
      <ProShell dashboardReference>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-dashboard-green" />
        </div>
      </ProShell>
    );
  }

  return (
    <ProShell dashboardReference>
      <div className="dashboard-reference controle-page min-h-[calc(100vh-4rem)] bg-dashboard-navy p-3 sm:p-5 lg:p-6">
        <div className="mx-auto flex max-w-[1700px] flex-col gap-4">
          <header className="flex flex-col gap-3 rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-dashboard-on-navy sm:text-3xl">
                <Gauge className="h-6 w-6 text-dashboard-green" />
                Centre de contrôle
              </h1>
              <p className="mt-1 text-sm text-dashboard-on-navy-muted">
                <span className="first-letter:uppercase">{dateLongue(maintenant)}</span> ·{" "}
                <span className="font-semibold text-dashboard-green">{heure(maintenant)}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1 rounded-md border border-dashboard-navy-line bg-dashboard-navy p-1">
                {PERIODES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriodeChoisie(p.id)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold transition ${
                      periode === p.id
                        ? "bg-dashboard-green text-dashboard-navy"
                        : "text-dashboard-on-navy-muted hover:text-dashboard-on-navy"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {periode === "dates" ? (
                <div className="flex items-center gap-1 text-xs text-dashboard-on-navy-muted">
                  <label className="sr-only" htmlFor="ctrl-debut">Du</label>
                  <input id="ctrl-debut" type="date" value={plage.debut} onChange={(e) => setPlage((p) => ({ ...p, debut: e.target.value }))} className="rounded border border-dashboard-navy-line bg-dashboard-navy px-2 py-1 text-dashboard-on-navy [color-scheme:dark]" />
                  au
                  <label className="sr-only" htmlFor="ctrl-fin">Au</label>
                  <input id="ctrl-fin" type="date" value={plage.fin} onChange={(e) => setPlage((p) => ({ ...p, fin: e.target.value }))} className="rounded border border-dashboard-navy-line bg-dashboard-navy px-2 py-1 text-dashboard-on-navy [color-scheme:dark]" />
                </div>
              ) : null}
              <Button asChild variant="outline" size="sm" className="border-dashboard-navy-line bg-transparent text-dashboard-on-navy hover:bg-dashboard-navy-line">
                <Link to="/planning">
                  <CalendarClock className="h-4 w-4" />
                  Planning
                </Link>
              </Button>
            </div>
          </header>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            <Carte label={`Rendez-vous (${periodeInfo.label.toLowerCase()})`} valeur={String(avancement.total)} detail={`${km} km planifiés`} accent="blue" onClick={()=>setConsultation({titre:'Rendez-vous',type:'tous'})} />
            <Carte label="Terminés" valeur={String(avancement.termines)} detail={`${avancement.pourcentage} % ${periodeInfo.libelle}`} accent="green" onClick={()=>setConsultation({titre:'Chantiers terminés',type:'termines'})} />
            <Carte label="Restants" valeur={String(avancement.restants)} detail={`à réaliser ${periodeInfo.libelle}`} accent="orange" onClick={()=>setConsultation({titre:'Chantiers restants',type:'restants'})} />
            <Carte
              label="Chantiers en pause"
              valeur={String(dossiersControle(selection, {titre:'Pauses',type:'pauses'}).length)}
              detail="voir les motifs de pause"
              accent="orange"
              onClick={()=>setConsultation({titre:'Chantiers en pause',type:'pauses'})}
            />
            <Carte
              label="Chantiers avec problématique"
              valeur={String(dossiersControle(selection, {titre:'Problématiques',type:'alertes'}).length)}
              detail="voir les problèmes signalés"
              accent="alert"
              onClick={()=>setConsultation({titre:'Chantiers avec problématique',type:'alertes'})}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,.85fr)]">
            <section className="overflow-hidden rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-dashboard-navy-line px-4 py-2">
                <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
                  <MapPin className="h-4 w-4 text-dashboard-green" />
                  Chantiers — {periodeInfo.label}
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex shrink-0 items-center gap-3 text-xs text-dashboard-on-navy-muted">
                    <span className="flex items-center gap-1 whitespace-nowrap">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COULEUR_AFFECTE }} />
                      Affecté
                    </span>
                    <span className="flex items-center gap-1 whitespace-nowrap">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: COULEUR_A_AFFECTER }} />
                      À affecter
                    </span>
                  </span>
                  {markers.length > 0 ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCarteGrande(true)}
                      className="border-dashboard-navy-line bg-transparent text-dashboard-on-navy hover:bg-dashboard-navy-line"
                    >
                      <Maximize2 className="h-4 w-4" />
                      Carte en grand
                    </Button>
                  ) : null}
                </div>
              </div>
              {markers.length ? (
                !carteGrande ? (
                  <InterventionsMap
                    markers={markers}
                    onSelect={id=>setConsultation({titre:'Dossier du chantier',type:'chantier',valeur:id})}
                    height={520}
                    techniciens={basesTech.data}
                    presentationBornes
                    scrollWheelZoom
                  />
                ) : null
              ) : (
                <div className="flex h-72 flex-col items-center justify-center gap-2 text-dashboard-on-navy-muted">
                  <MapPin className="h-7 w-7" />
                  <p className="text-sm">Aucun chantier géolocalisé sur cette période.</p>
                </div>
              )}
            </section>

            <div className="flex flex-col gap-4">
              <section className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised p-4">
                <h2 className="text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
                  Avancement — {periodeInfo.label}
                </h2>
                <button type="button" aria-label="Consulter les chantiers de l’avancement" onClick={()=>setConsultation({titre:'Avancement des chantiers',type:'tous'})} className="mt-3 flex w-full items-center gap-4 rounded-md text-left hover:bg-dashboard-navy-line focus-visible:outline-2 focus-visible:outline-dashboard-green">
                  <Anneau pourcentage={avancement.pourcentage} />
                  <div className="min-w-0 text-dashboard-on-navy">
                    <p className="text-3xl font-extrabold leading-none">{avancement.pourcentage} %</p>
                    <p className="mt-1 text-xs text-dashboard-on-navy-muted">
                      {avancement.termines} terminé(s) sur {avancement.total}
                    </p>
                  </div>
                </button>
              </section>

              <section className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised p-4">
                <h2 className="text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
                  Rangement des chantiers
                </h2>
                {categories.length ? (
                  <ul className="mt-3 space-y-2">
                    {categories.map((c) => (
                      <li key={c.id}><button type="button" aria-label={`Consulter ${c.label}`} onClick={()=>setConsultation({titre:c.label,type:'categorie',valeur:c.id})} className="w-full space-y-1 rounded-md p-1 text-left hover:bg-dashboard-navy-line focus-visible:outline-2 focus-visible:outline-dashboard-green">
                        <div className="flex items-center justify-between gap-2 text-xs text-dashboard-on-navy">
                          <span className="truncate">{c.label}</span>
                          <strong>{c.total}</strong>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-dashboard-navy-line">
                          <div
                            className="h-full rounded-full bg-dashboard-green"
                            style={{ width: `${Math.round((c.total / Math.max(avancement.total, 1)) * 100)}%` }}
                          />
                        </div>
                      </button></li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-dashboard-on-navy-muted">Rien à ranger sur cette période.</p>
                )}
              </section>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Bloc titre={`Équipes — ${periodeInfo.label}`} icone={Users}>
              {equipes.length ? (
                <ul className="divide-y divide-dashboard-navy-line">
                  {equipes.map((e) => (
                    <li key={e.nom}><button type="button" aria-label={`Consulter les chantiers de ${e.nom}`} onClick={()=>setConsultation({titre:`Équipe — ${e.nom}`,type:'equipe',valeur:e.nom})} className="flex w-full items-center justify-between gap-3 rounded-md py-2.5 text-left hover:bg-dashboard-navy-line focus-visible:outline-2 focus-visible:outline-dashboard-green">
                      <span className="min-w-0 truncate text-sm text-dashboard-on-navy">{e.nom}</span>
                      <span className="shrink-0 text-xs text-dashboard-on-navy-muted">
                        {e.termines}/{e.total} terminé(s)
                        {!e.total ? <span className="block">Aucun RDV sur cette période</span> : null}
                        {e.cadence ? <> · <strong className="text-dashboard-green">{e.cadence.toLocaleString("fr-FR")}/jour</strong></> : null}
                      </span>
                    </button></li>
                  ))}
                </ul>
              ) : (
                <Vide>Personne n'est affecté sur cette période.</Vide>
              )}
            </Bloc>

            <Bloc titre="Opérateurs" icone={RouteIcon}>
              {operateurs.length ? (
                <ul className="divide-y divide-dashboard-navy-line">
                  {operateurs.slice(0, 6).map((o) => (
                    <li key={o.nom}><button type="button" aria-label={`Consulter les chantiers ${o.nom}`} onClick={()=>setConsultation({titre:`Opérateur — ${o.nom}`,type:'operateur',valeur:o.nom})} className="flex w-full items-center justify-between gap-3 rounded-md py-2.5 text-left hover:bg-dashboard-navy-line focus-visible:outline-2 focus-visible:outline-dashboard-green">
                      <span className="min-w-0 truncate text-sm text-dashboard-on-navy">{o.nom}</span>
                      <span className="shrink-0 text-xs text-dashboard-on-navy-muted">
                        <strong className="text-sm text-dashboard-orange">{o.enCours}</strong> en cours · {o.termines} terminé(s)
                      </span>
                    </button></li>
                  ))}
                </ul>
              ) : (
                <Vide>Aucun opérateur rattaché.</Vide>
              )}
            </Bloc>

            <Bloc titre="Prochains rendez-vous — 7 jours" icone={CalendarClock}>
              {prochains.length ? (
                <div className="divide-y divide-dashboard-navy-line">
                  {prochains.map((g, i) => {
                    const ouvert = joursOuverts[g.jour] ?? i === 0;
                    const libelle = new Date(`${g.jour}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "2-digit", month: "2-digit" });
                    return (
                      <div key={g.jour} className="py-1.5">
                        <button
                          type="button"
                          aria-expanded={ouvert}
                          onClick={() => setJoursOuverts((o) => ({ ...o, [g.jour]: !ouvert }))}
                          className="flex w-full items-center justify-between gap-2 py-1 text-left"
                        >
                          <span className="flex items-center gap-1 text-sm font-semibold capitalize text-dashboard-on-navy">
                            {ouvert ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            {libelle}
                          </span>
                          <span className="shrink-0 text-xs text-dashboard-green">{g.items.length} RDV</span>
                        </button>
                        {ouvert ? (
                          <ul className="mt-1 space-y-1.5 pl-5">
                            {g.items.map((r) => {
                              const dep = departementChantier(r.cp_ville);
                              const tech = r.technicien?.trim() ? nomEquipeUnifie(r.technicien, nomsEquipe, "À affecter") : r.mission_technicien_id ? "Technicien affecté" : "À affecter";
                              return (
                                <li key={r.id}>
                                  <Link to="/planning" search={{ rdv: r.id }} className="block">
                                    <span className="flex items-center justify-between gap-2">
                                      <span className="min-w-0 truncate text-sm text-dashboard-on-navy">{r.client_nom ?? "Chantier"}</span>
                                      <span className="shrink-0 text-xs font-semibold text-dashboard-green">
                                        {new Date(r.date_debut).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                                      </span>
                                    </span>
                                    <span className="block truncate text-xs text-dashboard-on-navy-muted">
                                      {tech === "À affecter" ? <span className="text-dashboard-orange">À affecter</span> : tech}
                                      {dep ? ` · Dép. ${dep}` : ""}
                                      {r.cp_ville ? ` · ${r.cp_ville}` : ""}
                                    </span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Vide>Aucun rendez-vous sur les 7 prochains jours.</Vide>
              )}
            </Bloc>
          </div>

          <section className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashboard-navy-line pb-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
                <Euro className="h-4 w-4 text-dashboard-green" />
                Finances
              </h2>
              <Button asChild variant="outline" size="sm" className="border-dashboard-navy-line bg-transparent text-dashboard-on-navy hover:bg-dashboard-navy-line">
                <Link to="/factures">
                  <Receipt className="h-4 w-4" />
                  Factures
                </Link>
              </Button>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
              <Link to="/factures" aria-label="Consulter les factures du chiffre d’affaires encaissé" className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy p-4 hover:border-dashboard-green focus-visible:outline-2 focus-visible:outline-dashboard-green">
                <p className="text-xs font-semibold uppercase tracking-wide text-dashboard-on-navy-muted">
                  Chiffre d’affaires encaissé
                </p>
                <p className="mt-2 text-3xl font-extrabold leading-none text-dashboard-green">
                  {euro(statsFinances?.caEncaisse ?? 0)}
                </p>
                <p className="mt-2 text-xs text-dashboard-on-navy-muted">
                  {euro(statsFinances?.caMois ?? 0)} encaissé ce mois
                </p>
              </Link>

              <Link to="/factures" aria-label="Consulter les factures en attente" className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy p-4 hover:border-dashboard-green focus-visible:outline-2 focus-visible:outline-dashboard-green">
                <p className="text-xs font-semibold uppercase tracking-wide text-dashboard-on-navy-muted">
                  Factures en attente
                </p>
                <p className="mt-2 text-3xl font-extrabold leading-none text-dashboard-orange">
                  {euro(statsFinances?.caEnAttente ?? 0)}
                </p>
                <p className="mt-2 text-xs text-dashboard-on-navy-muted">
                  {facturesEnAttente.length} facture(s) à encaisser
                </p>
              </Link>

              <div className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-dashboard-on-navy-muted">
                  Prochaines factures à encaisser
                </p>
                {facturesEnAttente.length ? (
                  <ul className="mt-2 max-h-80 divide-y divide-dashboard-navy-line overflow-y-auto">
                    {(toutesFactures ? facturesEnAttente : facturesEnAttente.slice(0, 4)).map((f) => (
                      <li key={f.id} className="py-2">
                        <Link
                          to="/factures/$id"
                          params={{ id: f.id }}
                          className="flex items-center justify-between gap-3"
                        >
                          <span className="min-w-0 truncate text-sm text-dashboard-on-navy">
                            {f.client_nom} <span className="text-xs text-dashboard-on-navy-muted">· {f.numero}</span>
                          </span>
                          <strong className="shrink-0 text-xs font-semibold text-dashboard-green">
                            {euro(Number(f.total_ttc ?? 0))}
                          </strong>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-dashboard-on-navy-muted">Aucune facture en attente.</p>
                )}
                {facturesEnAttente.length > 4 ? (
                  <button type="button" aria-expanded={toutesFactures} onClick={() => setToutesFactures((v) => !v)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-dashboard-green hover:underline">
                    {toutesFactures ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                    {toutesFactures ? "Replier" : `Voir les ${facturesEnAttente.length} factures`}
                  </button>
                ) : null}

              </div>
            </div>
          </section>
        </div>
        <Dialog open={Boolean(consultation)} onOpenChange={ouvert=>{if(!ouvert)setConsultation(null);}}>
          <DialogContent className="pro-shell max-h-[85vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{consultation?.titre}</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">{periodeInfo.label} · Consultation uniquement</p>
            {consultation && (() => {
              const dossiers = dossiersControle(selection, consultation, (basesTech.data ?? []).map(t => t.nom));
              return <>
                <p className="font-semibold">{dossiers.length} chantier(s)</p>
                {!dossiers.length ? <p>Aucun chantier dans cette sélection.</p> : <ul className="space-y-2">
                  {dossiers.map(r => {
                    const motif = motifIncidentControle(r);
                    return <li key={r.id}>
                      <Link to="/planning" search={{rdv:r.id}} onClick={() => setConsultation(null)} className="block rounded-lg border border-border p-3 hover:border-primary">
                        <strong className="block">{r.client_nom ?? 'Chantier'}</strong>
                        <span className="block text-sm text-muted-foreground">{creneauTexte(r.date_debut,null,true)} · {r.cp_ville ?? 'Adresse à préciser'}</span>
                        {motif && <span className={`my-2 block rounded-md border p-2 text-sm ${r.probleme ? 'border-dashboard-alert/40 text-dashboard-alert' : 'border-dashboard-orange/40 text-dashboard-orange'}`}>
                          <span className="block font-semibold">{[r.statut === 'en_pause' ? 'En pause' : null, r.probleme ? 'Problématique' : null].filter(Boolean).join(' · ')}</span>
                          <span className="block whitespace-pre-wrap break-words">{motif}</span>
                        </span>}
                        <span className="block text-xs text-primary">{nomEquipeUnifie(r.technicien,nomsEquipe)} · Ouvrir le dossier</span>
                      </Link>
                    </li>;
                  })}
                </ul>}
              </>;
            })()}
            <DialogFooter>
              <DialogClose asChild><Button type="button" variant="outline">Fermer</Button></DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {carteGrande ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Carte des chantiers en grand"
            className="fixed inset-0 z-50 flex flex-col bg-dashboard-navy p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
                <MapPin className="h-4 w-4 text-dashboard-green" />
                Chantiers — {periodeInfo.label}
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCarteGrande(false)}
                className="border-dashboard-navy-line bg-transparent text-dashboard-on-navy hover:bg-dashboard-navy-line"
              >
                <X className="h-4 w-4" />
                Fermer la carte
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-dashboard-navy-line">
              <InterventionsMap
                markers={markers}
                onSelect={id=>{setCarteGrande(false);setConsultation({titre:'Dossier du chantier',type:'chantier',valeur:id});}}
                techniciens={basesTech.data}
                height={760}
                presentationBornes
                scrollWheelZoom
              />
            </div>
          </div>
        ) : null}
      </div>
    </ProShell>
  );
}

function Carte({
  label,
  valeur,
  detail,
  accent,
  onClick,
}: {
  label: string;
  valeur: string;
  detail: string;
  accent: "blue" | "green" | "orange" | "alert";
  onClick: () => void;
}) {
  const teinte = {
    blue: "text-dashboard-blue",
    green: "text-dashboard-green",
    orange: "text-dashboard-orange",
    alert: "text-dashboard-alert",
  }[accent];
  return (
    <button type="button" aria-label={`Consulter ${label}`} onClick={onClick} className="min-w-0 rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised p-3 text-left hover:border-dashboard-green focus-visible:outline-2 focus-visible:outline-dashboard-green">
      <p className="min-h-8 text-xs font-semibold uppercase tracking-wide text-dashboard-on-navy-muted">{label}</p>
      <p className={`mt-1 text-3xl font-extrabold leading-none ${teinte}`}>{valeur}</p>
      <p className="mt-2 text-xs text-dashboard-on-navy-muted">{detail}</p>
    </button>
  );
}

function Anneau({ pourcentage }: { pourcentage: number }) {
  const p = Math.max(0, Math.min(100, pourcentage));
  return (
    <div
      className="grid h-20 w-20 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--dashboard-green) ${p}%, var(--dashboard-navy-line) ${p}% 100%)`,
      }}
      aria-hidden="true"
    >
      <div className="grid h-14 w-14 place-items-center rounded-full bg-dashboard-navy-raised text-sm font-bold text-dashboard-on-navy">
        {p}%
      </div>
    </div>
  );
}

function Bloc({
  titre,
  icone: Icone,
  children,
}: {
  titre: string;
  icone: typeof Users;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-dashboard-navy-line bg-dashboard-navy-raised p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-dashboard-on-navy">
        <Icone className="h-4 w-4 text-dashboard-green" />
        {titre}
      </h2>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Vide({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 py-3 text-sm text-dashboard-on-navy-muted">
      <TriangleAlert className="h-4 w-4" />
      {children}
    </p>
  );
}
