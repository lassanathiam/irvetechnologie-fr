import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, Columns3, Euro, FileText, Home, ListChecks, Loader2, LogOut, Trash2, Upload } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { CarteChantierEspace } from "@/components/CarteChantierEspace";
import { EchangesSousTraitant } from "@/components/EchangesSousTraitant";
import {
  definirBaseSousTraitant,
  deposerDocumentSousTraitant,
  gestionSousTraitant,
  lienDocumentSousTraitant,
  supprimerDocumentSousTraitant,
} from "@/lib/partenaires.functions";
import {
  ETAPES_AVANCEMENT,
  ETAPES_DOSSIER,
  ETAPES_FINANCE,
  JALONS_DOSSIER,
  PIECES_ADMINISTRATIVES,
  TAILLE_MAX_DOCUMENT,
  chantiersFacturables,
  documentRecevable,
  etapeAvancement,
  etapeDossier,
  etapeFinance,
  factureDuChantier,
  libelleCategorie,
  piecesManquantes,
  totauxFinance,
  validitePiece,
  type CategorieDocument,
  type EtapeAvancement,
  type EtapeDossier,
  type EtapeFinance,
} from "@/lib/documents-sous-traitant";

type Gestion = Awaited<ReturnType<typeof gestionSousTraitant>>;
type Chantier = Gestion["chantiers"][number];
type Onglet = "avancement" | "attachements" | "finances" | "documents" | "echanges";

const CHAMP = "mt-1 w-full rounded-md border border-border bg-input px-3 py-2 text-sm";
const eur = (n: number | null | undefined) =>
  n == null ? "—" : `${Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € HT`;
const jour = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—");
const jourHeure = (d: string) => new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

const lireFichier = (f: File) =>
  new Promise<string>((ok, ko) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ko(new Error("Fichier illisible."));
    r.readAsDataURL(f);
  });

/** Portail de gestion du sous-traitant : suivi, finances et pièces. Le travail de terrain se fait dans l'application technicien. */
export function EspaceSousTraitant({ token, session, onDeconnexion }: { token: string; session: string; onDeconnexion: () => void }) {
  const qc = useQueryClient();
  const charger = useServerFn(gestionSousTraitant);
  const q = useQuery({ queryKey: ["gestion-sous-traitant", token], queryFn: () => charger({ data: { token, session } }) });
  const [onglet, setOnglet] = useState<Onglet>("avancement");
  const rafraichir = () => qc.invalidateQueries({ queryKey: ["gestion-sous-traitant", token] });

  const manquantes = q.data ? piecesManquantes(q.data.documents) : [];
  const ONGLETS: { cle: Onglet; label: string; Icone: typeof Euro }[] = [
    { cle: "avancement", label: "Avancement", Icone: ListChecks },
    { cle: "attachements", label: "Attachements", Icone: Columns3 },
    { cle: "finances", label: "Finances", Icone: Euro },
    { cle: "documents", label: "Documents", Icone: FileText },
    { cle: "echanges", label: "Échanges", Icone: FileText },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className={`mx-auto space-y-5 px-4 py-6 ${onglet === "attachements" ? "max-w-7xl" : "max-w-4xl"}`}>
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo />
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Espace sous-traitant</p>
              <h1 className="truncate text-lg font-bold">{q.data?.nom ?? "…"}</h1>
            </div>
          </div>
          <button type="button" onClick={onDeconnexion} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <LogOut className="h-4 w-4" /> Déconnexion
          </button>
        </header>

        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Rubriques">
          {ONGLETS.map(({ cle, label, Icone }) => (
            <button
              key={cle}
              type="button"
              aria-pressed={onglet === cle}
              onClick={() => setOnglet(cle)}
              className={`relative inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-2 py-2 text-sm font-semibold ${onglet === cle ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
            >
              <Icone className="h-4 w-4" /> {label}
              {cle === "documents" && manquantes.length > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-orange-500 px-1.5 text-[11px] font-bold text-white">{manquantes.length}</span>
              )}
            </button>
          ))}
        </nav>

        {q.isPending && <p className="inline-flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p>}
        {q.isError && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">Lecture impossible. Réessayez dans un instant.</p>}

        {q.data && onglet === "avancement" && <Avancement chantiers={q.data.chantiers} token={token} session={session} />}
        {q.data && onglet === "attachements" && <SuiviAttachements chantiers={q.data.chantiers} />}
        {q.data && onglet === "finances" && <Finances token={token} session={session} gestion={q.data} onChange={rafraichir} />}
        {q.data && onglet === "documents" && <Documents token={token} session={session} gestion={q.data} onChange={rafraichir} />}
        {q.data && onglet === "echanges" && <EchangesSousTraitant acces={{ token, session }} />}
      </div>
    </main>
  );
}

function LigneChantier({ c, droite, suivi, token, session }: { c: Chantier; droite?: React.ReactNode; suivi?: boolean; token: string; session: string }) {
  return (
    <CarteChantierEspace c={c} token={token} session={session} droite={droite}>
      {suivi && (
        <ol className="mt-2 flex flex-wrap gap-1" aria-label="Suivi du dossier">
          {JALONS_DOSSIER.map((j) => (
            <li key={j.cle} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${c.jalons[j.cle] ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-border text-muted-foreground"}`}>
              {c.jalons[j.cle] ? <CheckCircle2 className="h-3 w-3" /> : <span className="h-2 w-2 rounded-full border border-current" />} {j.label}
              <span className="sr-only">{c.jalons[j.cle] ? " : fait" : " : pas encore"}</span>
            </li>
          ))}
        </ol>
      )}
      {c.articles.length > 0 && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer font-semibold text-primary">
            {c.articles.length} article{c.articles.length > 1 ? "s" : ""} saisi{c.articles.length > 1 ? "s" : ""} sur place · {eur(c.part_articles)}
          </summary>
          <ul className="mt-1 space-y-1">
            {c.articles.map((a, i) => (
              <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded border border-border px-2 py-1">
                <span className="min-w-0">{a.libelle} <span className="text-muted-foreground">× {a.quantite.toLocaleString("fr-FR")}{a.unite ? ` ${a.unite}` : ""}</span></span>
                <span className="font-semibold">{eur(a.part)}</span>
              </li>
            ))}
          </ul>
          {c.ecart !== 0 && (
            <p className="mt-1 flex items-start gap-1 text-orange-600 dark:text-orange-400">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> Montant retenu par le bureau : {eur(c.montant_sous_traitant_ht)}. Écart avec votre saisie : contactez le bureau avant de facturer.
            </p>
          )}
        </details>
      )}
    </CarteChantierEspace>
  );
}

function Avancement({ chantiers, token, session }: { chantiers: Chantier[]; token: string; session: string }) {
  const [ouverte, setOuverte] = useState<EtapeAvancement>("a_venir");
  const groupes = useMemo(() => {
    const g: Record<EtapeAvancement, Chantier[]> = { a_venir: [], en_cours: [], a_reprendre: [], termine: [] };
    for (const c of chantiers) {
      const e = etapeAvancement(c);
      if (e && !(e !== "termine" && c.archive)) g[e].push(c);
    }
    for (const cle of ["a_venir", "en_cours", "a_reprendre"] as const) g[cle].sort((a, b) => a.date_debut.localeCompare(b.date_debut));
    return g;
  }, [chantiers]);
  const liste = groupes[ouverte];
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ETAPES_AVANCEMENT.map((e) => (
          <button key={e.cle} type="button" aria-pressed={ouverte === e.cle} onClick={() => setOuverte(e.cle)} className={`rounded-lg border bg-card p-3 text-left ${ouverte === e.cle ? "border-primary ring-2 ring-primary/40" : "border-border"}`}>
            <span className={`block h-1.5 w-8 rounded-full ${e.teinte}`} />
            <span className="mt-2 block text-2xl font-bold">{groupes[e.cle].length}</span>
            <span className="block text-xs text-muted-foreground">{e.label}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Le démarrage, les photos et la fin de chantier se font dans l’application du technicien ; l’avancement se met à jour ici tout seul.</p>
      {liste.length === 0 ? <p className="text-sm text-muted-foreground">Aucun chantier dans cette étape.</p> : <ul className="space-y-2">{liste.slice(0, 200).map((c) => <LigneChantier key={c.id} c={c} token={token} session={session} />)}</ul>}
    </section>
  );
}

/** Vue d'ensemble : chaque chantier terminé est rangé dans la colonne de son étape, sans rien ouvrir. */
function SuiviAttachements({ chantiers }: { chantiers: Chantier[] }) {
  const [tout, setTout] = useState<EtapeDossier[]>([]);
  const colonnes = useMemo(() => {
    const g = Object.fromEntries(ETAPES_DOSSIER.map((e) => [e.cle, [] as Chantier[]])) as Record<EtapeDossier, Chantier[]>;
    for (const c of chantiers) if (etapeAvancement(c) === "termine") g[etapeDossier(c.jalons)].push(c);
    for (const l of Object.values(g)) l.sort((a, b) => (b.termine_at ?? b.date_debut).localeCompare(a.termine_at ?? a.date_debut));
    return g;
  }, [chantiers]);
  const total = ETAPES_DOSSIER.reduce((s, e) => s + colonnes[e.cle].length, 0);
  return (
    <section className="space-y-4" aria-label="Suivi des attachements">
      <div>
        <h2 className="text-base font-bold">Suivi des attachements</h2>
        <p className="text-xs text-muted-foreground">Vos {total} chantier{total > 1 ? "s" : ""} terminé{total > 1 ? "s" : ""}, rangé{total > 1 ? "s" : ""} par étape. Chaque chantier avance tout seul d’une colonne à l’autre : vous n’avez rien à faire ni à ouvrir.</p>
      </div>
      {total > 0 && (
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          {ETAPES_DOSSIER.map((e) => colonnes[e.cle].length > 0 && <span key={e.cle} className={e.teinte} style={{ width: `${(colonnes[e.cle].length / total) * 100}%` }} />)}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {ETAPES_DOSSIER.map((e, i) => {
          const liste = colonnes[e.cle];
          const visibles = tout.includes(e.cle) ? liste : liste.slice(0, 8);
          return (
            <section key={e.cle} aria-label={e.label} className={`min-w-0 rounded-lg border-2 bg-card ${e.bord}`}>
              <header className="border-b border-border p-3">
                <span className={`block h-1.5 w-10 rounded-full ${e.teinte}`} />
                <p className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Étape {i + 1}</span>
                  <span className="text-2xl font-bold">{liste.length}</span>
                </p>
                <h3 className="text-sm font-bold leading-tight">{e.label}</h3>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{e.aide}</p>
              </header>
              {liste.length === 0 ? <p className="p-3 text-xs text-muted-foreground">Aucun chantier.</p> : (
                <ul className="divide-y divide-border">
                  {visibles.map((c) => (
                    <li key={c.id} className="px-3 py-2">
                      <p className="truncate text-sm font-bold">{c.client_nom}</p>
                      {c.montant_sous_traitant_ht != null && <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{eur(c.montant_sous_traitant_ht)}</p>}
                      <p className="truncate text-[11px] text-muted-foreground">{[c.cp_ville, c.termine_at ? `terminé le ${jour(c.termine_at)}` : null].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                </ul>
              )}
              {liste.length > 8 && (
                <button type="button" onClick={() => setTout((l) => (l.includes(e.cle) ? l.filter((x) => x !== e.cle) : [...l, e.cle]))} className="w-full border-t border-border px-3 py-2 text-xs font-semibold text-primary">
                  {tout.includes(e.cle) ? "Réduire" : `Voir les ${liste.length - 8} autres`}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

const moisCle = (d: string | null) => (d ? d.slice(0, 7) : "");
const moisLabel = (cle: string) => new Date(`${cle}-15`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

function Finances({ token, session, gestion, onChange }: { token: string; session: string; gestion: Gestion; onChange: () => Promise<unknown> }) {
  const factures = gestion.documents.filter((d) => d.categorie === "facture");
  const [mois, setMois] = useState("");
  const [ouverte, setOuverte] = useState<EtapeFinance>("a_facturer");
  const [depot, setDepot] = useState(false);
  const termines = gestion.chantiers.filter((c) => etapeFinance(c, factures) !== null);
  const listeMois = [...new Set(termines.map((c) => moisCle(c.termine_at ?? c.date_debut)))].filter(Boolean).sort().reverse();
  const visibles = mois ? termines.filter((c) => moisCle(c.termine_at ?? c.date_debut) === mois) : termines;
  const totaux = totauxFinance(visibles, factures);
  const liste = visibles.filter((c) => etapeFinance(c, factures) === ouverte);
  const facturables = chantiersFacturables(gestion.chantiers, factures);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="text-xs text-muted-foreground">Période
          <select value={mois} onChange={(e) => setMois(e.target.value)} className={`${CHAMP} min-w-44`}>
            <option value="">Depuis le début</option>
            {listeMois.map((m) => <option key={m} value={m}>{moisLabel(m)}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => setDepot((o) => !o)} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          <Upload className="h-4 w-4" /> Déposer une facture
        </button>
      </div>

      {depot && <DepotFacture token={token} session={session} facturables={facturables} onFait={async () => { await onChange(); setDepot(false); setOuverte("facture"); }} />}

      <div className="grid gap-2 sm:grid-cols-3">
        {ETAPES_FINANCE.map((e) => (
          <button key={e.cle} type="button" aria-pressed={ouverte === e.cle} onClick={() => setOuverte(e.cle)} className={`rounded-lg border bg-card p-3 text-left ${ouverte === e.cle ? "border-primary ring-2 ring-primary/40" : "border-border"}`}>
            <span className={`block h-1.5 w-8 rounded-full ${e.teinte}`} />
            <span className="mt-2 block text-xl font-bold">{eur(totaux[e.cle].montant)}</span>
            <span className="block text-xs text-muted-foreground">{e.label} · {totaux[e.cle].nb} chantier{totaux[e.cle].nb > 1 ? "s" : ""}</span>
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">Sous chaque chantier : où en est son dossier, de l’attachement jusqu’à la facturation, et les articles saisis sur place par le technicien.</p>
      {liste.length === 0 ? <p className="text-sm text-muted-foreground">Aucun chantier dans cette étape.</p> : (
        <ul className="space-y-2">
          {liste.slice(0, 300).map((c) => {
            const f = factureDuChantier(c.id, factures);
            return (
              <LigneChantier key={c.id} c={c} token={token} session={session} suivi droite={
                <>
                  <span className="block font-bold">{eur(c.montant_sous_traitant_ht)}</span>
                  <span className="block text-[11px] text-muted-foreground">{c.source_montant === "articles" ? "Selon votre saisie, à valider par le bureau" : c.source_montant ? "Montant validé par le bureau" : "Montant pas encore validé"}</span>
                  <span className="block text-[11px] text-muted-foreground">Terminé le {jour(c.termine_at)}</span>
                  {f && <span className="block text-[11px] font-semibold text-primary">Facture {f.numero}{f.paye_at ? ` · payée le ${jour(f.paye_at)}` : ""}</span>}
                </>
              } />
            );
          })}
        </ul>
      )}

      {factures.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold">Mes factures déposées</h2>
          <ul className="space-y-2">
            {factures.map((f) => <LigneDocument key={f.id} token={token} session={session} doc={f} onChange={onChange} detail={`${f.rendezvous_ids.length} chantier${f.rendezvous_ids.length > 1 ? "s" : ""} · ${eur(f.montant_ht)} · ${f.paye_at ? `payée le ${jour(f.paye_at)}` : "en attente de règlement"}`} />)}
          </ul>
        </div>
      )}
    </section>
  );
}

function DepotFacture({ token, session, facturables, onFait }: { token: string; session: string; facturables: Chantier[]; onFait: () => Promise<unknown> }) {
  const deposer = useServerFn(deposerDocumentSousTraitant);
  const [numero, setNumero] = useState("");
  const [coches, setCoches] = useState<string[]>([]);
  const [montant, setMontant] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  const [id] = useState(() => crypto.randomUUID());
  const somme = facturables.filter((c) => coches.includes(c.id)).reduce((s, c) => s + Number(c.montant_sous_traitant_ht ?? 0), 0);

  async function envoyer() {
    if (!numero.trim()) return setErreur("Indiquez le numéro de la facture.");
    if (!coches.length) return setErreur("Cochez les chantiers que couvre cette facture.");
    if (!fichier || !documentRecevable(fichier.name, fichier.size)) return setErreur("Joignez la facture en PDF ou en image (8 Mo maximum).");
    const n = montant.trim() ? Number(montant.replace(",", ".")) : somme;
    if (!Number.isFinite(n) || n < 0) return setErreur("Montant invalide.");
    setBusy(true); setErreur("");
    try {
      await deposer({ data: { token, session, id, categorie: "facture", nom: fichier.name, data_url: await lireFichier(fichier), numero: numero.trim(), montant_ht: Math.round(n * 100) / 100, rendezvous_ids: coches } });
      await onFait();
    } catch (e) { setErreur(e instanceof Error ? e.message : "Dépôt impossible."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-4 text-sm">
      <p className="font-semibold">Nouvelle facture</p>
      {facturables.length === 0 ? <p className="text-muted-foreground">Aucun chantier terminé n’attend de facture.</p> : (
        <>
          <fieldset>
            <legend className="text-xs text-muted-foreground">Chantiers couverts par cette facture</legend>
            <ul className="mt-1 max-h-64 space-y-1 overflow-y-auto">
              {facturables.map((c) => (
                <li key={c.id}>
                  <label className="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-card px-3 py-2">
                    <input type="checkbox" checked={coches.includes(c.id)} onChange={(e) => setCoches((l) => (e.target.checked ? [...l, c.id] : l.filter((x) => x !== c.id)))} />
                    <span className="min-w-0 truncate">{c.client_nom} <span className="text-xs text-muted-foreground">· {c.cp_ville ?? ""} · {jour(c.termine_at)}</span></span>
                    <span className="font-semibold">{eur(c.montant_sous_traitant_ht)}</span>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-3">
            <label>Numéro de facture<input value={numero} onChange={(e) => setNumero(e.target.value)} className={CHAMP} maxLength={60} /></label>
            <label>Montant HT (€)<input inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder={somme ? somme.toFixed(2).replace(".", ",") : ""} className={CHAMP} /></label>
            <label>Fichier (PDF ou image)<input type="file" accept=".pdf,image/png,image/jpeg,image/webp" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} className={CHAMP} /></label>
          </div>
          {erreur && <p role="alert" className="text-destructive">{erreur}</p>}
          <button type="button" disabled={busy} onClick={() => void envoyer()} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Envoyer la facture
          </button>
        </>
      )}
    </div>
  );
}

function LigneDocument({ token, session, doc, detail, onChange }: { token: string; session: string; doc: Gestion["documents"][number]; detail: string; onChange: () => Promise<unknown> }) {
  const lien = useServerFn(lienDocumentSousTraitant);
  const supprimer = useServerFn(supprimerDocumentSousTraitant);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  async function agir(fn: () => Promise<unknown>) {
    setBusy(true); setErreur("");
    try { await fn(); } catch (e) { setErreur(e instanceof Error ? e.message : "Action impossible."); } finally { setBusy(false); }
  }
  return (
    <li className="rounded-md border border-border bg-card px-3 py-2 text-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{doc.categorie === "facture" ? `Facture ${doc.numero ?? ""}` : libelleCategorie(doc.categorie)}</p>
          <p className="truncate text-xs text-muted-foreground">{detail}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" disabled={busy} aria-label={`Télécharger ${doc.nom}`} onClick={() => void agir(async () => { window.location.href = await lien({ data: { token, session, id: doc.id } }); })} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border"><Download className="h-4 w-4" /></button>
          {!doc.paye_at && (
            <button type="button" disabled={busy} aria-label={`Supprimer ${doc.nom}`} onClick={() => { if (window.confirm("Supprimer ce document ? Cette action est définitive.")) void agir(async () => { await supprimer({ data: { token, session, id: doc.id } }); await onChange(); }); }} className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border text-destructive"><Trash2 className="h-4 w-4" /></button>
          )}
        </div>
      </div>
      {erreur && <p role="alert" className="mt-1 text-xs text-destructive">{erreur}</p>}
    </li>
  );
}

function Documents({ token, session, gestion, onChange }: { token: string; session: string; gestion: Gestion; onChange: () => Promise<unknown> }) {
  const pieces = gestion.documents.filter((d) => d.categorie !== "facture");
  const manquantes = piecesManquantes(pieces);
  return (
    <section className="space-y-4">
      {manquantes.length > 0 ? (
        <p className="flex items-start gap-2 rounded-lg border border-orange-400/60 bg-orange-500/10 p-3 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" /> À fournir : {manquantes.map((p) => p.label).join(", ")}.</p>
      ) : (
        <p className="flex items-start gap-2 rounded-lg border border-emerald-400/60 bg-emerald-500/10 p-3 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> Votre dossier administratif est complet.</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {PIECES_ADMINISTRATIVES.map((p) => <PieceAdministrative key={p.cle} token={token} session={session} piece={p} docs={pieces.filter((d) => d.categorie === p.cle)} onChange={onChange} />)}
      </div>
      <BaseDepart token={token} session={session} adresse={gestion.base_adresse} onChange={onChange} />
    </section>
  );
}

function PieceAdministrative({ token, session, piece, docs, onChange }: { token: string; session: string; piece: (typeof PIECES_ADMINISTRATIVES)[number]; docs: Gestion["documents"]; onChange: () => Promise<unknown> }) {
  const deposer = useServerFn(deposerDocumentSousTraitant);
  const [expire, setExpire] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  const avecDate = piece.cle === "assurance" || piece.cle === "urssaf" || piece.cle === "autre";

  async function envoyer(f: File) {
    if (!documentRecevable(f.name, f.size)) return setErreur(`PDF ou image de ${TAILLE_MAX_DOCUMENT / 1024 / 1024} Mo maximum.`);
    setBusy(true); setErreur("");
    try {
      await deposer({ data: { token, session, id: crypto.randomUUID(), categorie: piece.cle as CategorieDocument, nom: f.name, data_url: await lireFichier(f), expire_le: avecDate && expire ? expire : null } });
      setExpire("");
      await onChange();
    } catch (e) { setErreur(e instanceof Error ? e.message : "Dépôt impossible."); }
    finally { setBusy(false); }
  }

  return (
    <article className="space-y-2 rounded-lg border border-border bg-card p-3 text-sm">
      <div>
        <p className="font-semibold">{piece.label}</p>
        <p className="text-xs text-muted-foreground">{piece.aide}</p>
      </div>
      {docs.length > 0 && (
        <ul className="space-y-1">
          {docs.map((d) => {
            const v = validitePiece(d.expire_le);
            return <LigneDocument key={d.id} token={token} session={session} doc={d} onChange={onChange} detail={`Déposé le ${jour(d.created_at)}${d.expire_le ? ` · ${v === "expiree" ? "expiré depuis le" : v === "bientot" ? "expire bientôt, le" : "valable jusqu’au"} ${jour(d.expire_le)}` : ""}`} />;
          })}
        </ul>
      )}
      {avecDate && <label className="block text-xs text-muted-foreground">Valable jusqu’au (facultatif)<input type="date" value={expire} onChange={(e) => setExpire(e.target.value)} className={CHAMP} /></label>}
      <label className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-primary/60 px-3 py-2 font-semibold text-primary ${busy ? "opacity-60" : ""}`}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {docs.length ? "Déposer une nouvelle version" : "Déposer"}
        <input type="file" disabled={busy} accept=".pdf,image/png,image/jpeg,image/webp" className="hidden" aria-label={`Déposer : ${piece.label}`} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void envoyer(f); }} />
      </label>
      {erreur && <p role="alert" className="text-xs text-destructive">{erreur}</p>}
    </article>
  );
}

function BaseDepart({ token, session, adresse, onChange }: { token: string; session: string; adresse: string | null; onChange: () => Promise<unknown> }) {
  const enregistrer = useServerFn(definirBaseSousTraitant);
  const [saisie, setSaisie] = useState(adresse ?? "");
  const [edition, setEdition] = useState(!adresse);
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState("");
  return (
    <div className="rounded-lg border border-border bg-card p-3 text-sm">
      <p className="inline-flex items-center gap-2 font-semibold"><Home className="h-4 w-4 text-primary" /> Adresse de départ de l’équipe</p>
      {edition ? (
        <form className="mt-2 flex flex-col gap-2 sm:flex-row" onSubmit={(e) => {
          e.preventDefault();
          setBusy(true); setErreur("");
          enregistrer({ data: { token, session, adresse: saisie } }).then(async () => { await onChange(); setEdition(false); }).catch((x) => setErreur(x instanceof Error ? x.message : "Enregistrement impossible.")).finally(() => setBusy(false));
        }}>
          <input value={saisie} onChange={(e) => setSaisie(e.target.value)} placeholder="N°, rue, code postal, ville" aria-label="Adresse de départ" className="flex-1 rounded-md border border-border bg-input px-3 py-2 text-sm" />
          <button disabled={busy} className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </form>
      ) : (
        <p className="mt-1 text-muted-foreground">{adresse} <button type="button" className="text-primary underline" onClick={() => setEdition(true)}>Modifier</button></p>
      )}
      {erreur && <p role="alert" className="mt-1 text-xs text-destructive">{erreur}</p>}
      <p className="mt-1 text-xs text-muted-foreground">Sert uniquement à calculer les distances des chantiers.</p>
    </div>
  );
}
