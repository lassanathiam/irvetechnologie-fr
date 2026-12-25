import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  Eye,
  FileText,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { getPhotoUrls, listDemandes } from "@/lib/photos.functions";
import { supprimerDemande, updateStatutDemande, updateSuiviDemande } from "@/lib/demandes-admin.functions";
import { LEAD_SOURCE_LABELS, type LeadSource } from "@/lib/lead-source";
import { ProShell } from "@/components/ProShell";
import { PropositionCatalogueButton } from "@/components/PropositionCatalogue";
import { telLien, whatsappLien } from "@/lib/contact-client";
import { dateFr } from "@/lib/company";
import { marquerToutesNotificationsLues } from "@/lib/notifications.functions";
import { ETAPES_DEMANDE, demandeOuverte, etapeDemande, type EtapeDemande } from "@/lib/suivi-demande";


export const Route = createFileRoute("/_authenticated/demandes/")({
  head: () => ({
    meta: [
      { title: "Demandes reçues — Espace pro IRVE Technologie" },
      {
        name: "description",
        content:
          "Boîte de réception des demandes clients avec les photos du tableau électrique, du cheminement et de l'emplacement de la borne.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DemandesPage,
});

/** Nature de la demande, affichée en évidence sur chaque fiche. */
const TYPE_DEMANDE_LABELS: Record<string, string> = {
  raccordement: "Demande de raccordement",
  intervention: "Demande d'intervention",
  maintenance: "Demande de maintenance",
  souscription: "Souscription formule",
  avis: "Avis client",
};

const FORMULE_LABELS: Record<string, string> = {
  serenite: "Sérénité",
  premium: "Sérénité+",
  pro: "Pro / Flotte",
  essentiel: "Essentiel",
  confort: "Confort",
};

const KIND_LABEL: Record<string, string> = {
  tableau: "Tableau électrique",
  linky: "Compteur Linky",
  cheminement: "Cheminement",
  borne: "Emplacement borne",
};

const AMBRE = { cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400", barre: "before:bg-amber-500", point: "bg-amber-500" };
const BLEU = { cls: "bg-sky-500/15 text-sky-600 dark:text-sky-400", barre: "before:bg-sky-500", point: "bg-sky-500" };
const VERT = { cls: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", barre: "before:bg-emerald-500", point: "bg-emerald-500" };

/** Couleur de chaque étape : l'étape vient des devis du client, jamais d'un choix de l'équipe. */
const STYLE_ETAPE: Record<EtapeDemande, { cls: string; barre: string; point: string }> = {
  nouvelle: { cls: "bg-primary/15 text-primary", barre: "before:bg-primary", point: "bg-primary" },
  devis_a_faire: AMBRE,
  devis_prepare: AMBRE,
  devis_envoye: BLEU,
  devis_consulte: BLEU,
  accepte: VERT,
  facture: VERT,
  refuse: { cls: "bg-destructive/15 text-destructive", barre: "before:bg-destructive", point: "bg-destructive" },
  sans_suite: { cls: "bg-muted text-muted-foreground", barre: "before:bg-muted-foreground", point: "bg-muted-foreground" },
};

const LABEL_ETAPE = Object.fromEntries(ETAPES_DEMANDE.map((e) => [e.cle, e.label])) as Record<EtapeDemande, string>;

const STATUT_DEVIS: Record<string, string> = {
  brouillon: "Brouillon, pas encore envoyé",
  a_valider: "À valider avant envoi",
  envoye: "Envoyé au client",
  accepte: "Accepté par le client",
  refuse: "Refusé par le client",
  expire: "Expiré",
};

const euros = (n: number | null | undefined) =>
  Number(n ?? 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

function DemandesPage() {
  const fetchDemandes = useServerFn(listDemandes);
  const setStatutFn = useServerFn(updateStatutDemande);
  const supprimerFn = useServerFn(supprimerDemande);
  const qc = useQueryClient();
  const demandes = useQuery({ queryKey: ["demandes"], queryFn: () => fetchDemandes() });
  const [open, setOpen] = useState<string | null>(null);
  const [filtre, setFiltre] = useState<"tous" | EtapeDemande>("tous");
  // Ouvrir cet écran vaut lecture des alertes « demandes clients » (pastille du menu).
  const lireAlertes = useServerFn(marquerToutesNotificationsLues);
  useEffect(() => {
    void lireAlertes({ data: { categorie: "demandes" } })
      .then(() => qc.invalidateQueries({ queryKey: ["notifications-non-lues"] }))
      .catch(() => undefined);
  }, [lireAlertes, qc]);
  const [profilFiltre, setProfilFiltre] = useState<"tous" | "particulier" | "professionnel" | "relance">("tous");

  const rafraichir = () => {
    qc.invalidateQueries({ queryKey: ["demandes"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const changer = useMutation({
    mutationFn: (v: { id: string; status: string }) => setStatutFn({ data: v }),
    onSuccess: rafraichir,
  });

  const supprimer = useMutation({
    mutationFn: (id: string) => supprimerFn({ data: { id } }),
    onSuccess: rafraichir,
  });


  const toutes = (demandes.data ?? []).map((d) => ({ ...d, etape: etapeDemande(d.status, d.devis) }));
  const aujourdhui = new Date().toISOString().slice(0, 10);
  const aRelancer = (d: (typeof toutes)[number]) =>
    !!d.relance_le && d.relance_le <= aujourdhui && demandeOuverte(d.etape);
  const visibles = toutes
    .filter((d) => filtre === "tous" || d.etape === filtre)
    .filter((d) =>
      profilFiltre === "tous"
        ? true
        : profilFiltre === "relance"
          ? aRelancer(d)
          : d.profil_client === profilFiltre,
    );

  return (
    <ProShell>
      <div className="pro-workspace">
      <div className="mb-6">
        <p className="text-mono text-[11px] uppercase tracking-[0.2em] text-primary">
          Boîte de réception
        </p>
        <h1 className="text-3xl font-semibold tracking-tight mt-2 flex items-center gap-2">
          <Inbox className="h-6 w-6 text-primary" /> Demandes clients
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          Vous envoyez un devis, le client l'accepte ou le refuse en ligne : l'avancement se met à
          jour tout seul. Chaque demande garde ses devis et sa facture sous la main.
        </p>
      </div>
      </div>

      <BilanLeads demandes={toutes} />

      <div className="flex flex-wrap items-center gap-2 mb-3">
        {([
          ["tous", "Tous les clients"],
          ["particulier", "Particuliers"],
          ["professionnel", "Professionnels"],
          ["relance", "À relancer"],
        ] as const).map(([v, l]) => {
          const nb =
            v === "tous"
              ? toutes.length
              : v === "relance"
                ? toutes.filter(aRelancer).length
                : toutes.filter((d) => d.profil_client === v).length;
          return (
            <button
              key={v}
              type="button"
              onClick={() => setProfilFiltre(v)}
              className={`text-[12px] px-3 py-1.5 rounded-full border transition ${
                profilFiltre === v
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:border-primary/60"
              }`}
            >
              {l} ({nb})
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {[{ cle: "tous" as const, filtre: "Toutes" }, ...ETAPES_DEMANDE].map((f) => {
          const nb = f.cle === "tous" ? toutes.length : toutes.filter((d) => d.etape === f.cle).length;
          if (f.cle !== "tous" && nb === 0 && filtre !== f.cle) return null;
          const on = filtre === f.cle;
          return (
            <button
              key={f.cle}
              type="button"
              aria-pressed={on}
              onClick={() => setFiltre(f.cle)}
              className={`text-mono text-[11px] px-3 py-1.5 rounded-full border inline-flex items-center gap-1.5 transition ${
                on
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:border-primary/60"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${f.cle === "tous" ? "bg-muted-foreground" : STYLE_ETAPE[f.cle].point}`}
              />
              {f.filtre} ({nb})
            </button>
          );
        })}
      </div>

      <div className="space-y-4">
        {demandes.isLoading ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : !visibles.length ? (
          <p className="text-sm text-muted-foreground">
            {toutes.length ? "Aucune demande dans cet état." : "Aucune demande pour le moment."}
          </p>
        ) : (
          visibles.map((d) => {
            const st = { ...STYLE_ETAPE[d.etape], label: LABEL_ETAPE[d.etape] };
            const ferme = d.etape === "refuse" || d.etape === "sans_suite";
            const tel = telLien(d.telephone);
            const wa = whatsappLien(
              d.telephone,
              `Bonjour ${d.nom}, Borne de l'Ouest au sujet de votre demande d'installation de borne de recharge.`,
            );
            return (
              <article
                key={d.id}
                className={`relative overflow-hidden bg-card border border-border rounded-xl shadow-sm transition hover:border-primary/40 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1.5 ${st.barre}`}
              >

                <button
                  type="button"
                  onClick={() => setOpen(open === d.id ? null : d.id)}
                  className="w-full text-left p-5 flex items-start justify-between gap-4 flex-wrap"
                >
                  <div>
                    <div className="font-bold flex items-center gap-2">
                      {d.nom}
                      <span className={`text-mono text-[10px] rounded-full px-2 py-0.5 ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-mono text-[11px] font-bold rounded-full border border-primary/50 text-primary px-2.5 py-1">
                        {TYPE_DEMANDE_LABELS[d.type_demande ?? "raccordement"] ??
                          "Demande de raccordement"}
                      </span>
                      {d.profil_client && (
                        <span className="text-mono text-[11px] rounded-full border border-border px-2.5 py-1">
                          {d.profil_client === "professionnel"
                            ? `Pro${d.secteur_pro ? ` · ${d.secteur_pro}` : ""}`
                            : "Particulier"}
                        </span>
                      )}
                      {d.lead_source && (
                        <span className="text-mono text-[11px] rounded-full bg-secondary text-secondary-foreground px-2.5 py-1">
                          {LEAD_SOURCE_LABELS[d.lead_source as LeadSource] ?? d.lead_source}
                        </span>
                      )}
                      {aRelancer(d) && (
                        <span className="text-mono text-[11px] font-bold rounded-full bg-destructive/15 text-destructive px-2.5 py-1">
                          À relancer
                        </span>
                      )}
                      {d.formule && (
                        <span className="text-mono text-[11px] rounded-full border border-border text-muted-foreground px-2.5 py-1">
                          Formule {FORMULE_LABELS[d.formule] ?? d.formule}
                        </span>
                      )}
                      {Number(d.nb_bornes ?? 0) > 0 && (
                        <span className="text-mono text-[11px] rounded-full border border-border text-muted-foreground px-2.5 py-1">
                          {d.nb_bornes} borne{Number(d.nb_bornes) > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3" /> {d.email}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3" /> {d.telephone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {d.code_postal}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div className="text-mono">{dateFr(d.created_at)}</div>
                    <div className="mt-1 inline-flex items-center gap-1">
                      <ImageIcon className="h-3 w-3" /> {d.photos.length} photo
                      {d.photos.length > 1 ? "s" : ""}
                    </div>
                  </div>
                </button>

                <div className="border-t border-border px-5 py-3 flex flex-wrap items-center gap-2">
                  {tel && (
                    <a
                      href={tel}
                      className="text-mono text-[11px] font-bold rounded-full border border-border px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:border-primary hover:text-primary"
                    >
                      <Phone className="h-3.5 w-3.5" /> Appeler
                    </a>
                  )}
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      className="text-mono text-[11px] font-bold rounded-full border border-emerald-500/50 text-emerald-600 dark:text-emerald-400 px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:bg-emerald-500/10"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  )}
                  {d.email && (
                    <a
                      href={`mailto:${d.email}`}
                      className="text-mono text-[11px] font-bold rounded-full border border-border px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:border-primary hover:text-primary"
                    >
                      <Mail className="h-3.5 w-3.5" /> Email
                    </a>
                  )}
                  <span className="w-px h-5 bg-border mx-1 hidden sm:block" />
                  <PropositionCatalogueButton
                    label="Réponse express"
                    prefill={{
                      nom: d.nom,
                      email: d.email,
                      telephone: d.telephone,
                      cp_ville: d.code_postal,
                      metrage_m: d.distance_m,
                    }}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground transition hover:bg-primary/90"
                  />
                  {!ferme && (
                    <Link
                      to="/devis"
                      search={{ demande: d.id }}
                      className="text-mono text-[11px] font-bold rounded-full border border-primary/50 text-primary px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:bg-primary hover:text-primary-foreground"
                    >
                      <FileText className="h-3.5 w-3.5" /> Devis détaillé <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                  {ferme ? (
                    <>
                      <button
                        type="button"
                        onClick={() => changer.mutate({ id: d.id, status: "en_cours" })}
                        disabled={changer.isPending}
                        className="text-mono text-[11px] font-bold rounded-full border border-amber-500/50 text-amber-600 dark:text-amber-400 px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:bg-amber-500/10 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Rouvrir la demande
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            !window.confirm(
                              `Supprimer définitivement la demande de ${d.nom} ? Cette action est irréversible.`,
                            )
                          )
                            return;
                          supprimer.mutate(d.id);
                        }}
                        disabled={supprimer.isPending}
                        className="text-mono text-[11px] font-bold rounded-full border border-destructive/50 text-destructive px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:bg-destructive/10 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Supprimer définitivement
                      </button>
                    </>
                  ) : (
                    d.etape !== "accepte" &&
                    d.etape !== "facture" && (
                      <span className="ml-auto flex flex-wrap items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">Réponse reçue par téléphone :</span>
                        <button
                          type="button"
                          onClick={() => changer.mutate({ id: d.id, status: "refuse" })}
                          disabled={changer.isPending}
                          className="text-mono text-[11px] rounded-full border border-border text-muted-foreground px-3 py-1.5 inline-flex items-center gap-1.5 transition hover:border-destructive hover:text-destructive disabled:opacity-40"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Le client a refusé
                        </button>
                        <button
                          type="button"
                          onClick={() => changer.mutate({ id: d.id, status: "clos" })}
                          disabled={changer.isPending}
                          className="text-mono text-[11px] rounded-full border border-border text-muted-foreground px-3 py-1.5 transition hover:border-primary hover:text-primary disabled:opacity-40"
                        >
                          Classer sans suite
                        </button>
                      </span>
                    )
                  )}
                </div>

                <DevisDeLaDemande devis={d.devis} />

                {open === d.id && (
                  <div className="border-t border-border p-5 space-y-5">
                    <div className="grid sm:grid-cols-4 gap-4 text-sm">
                      <Info label="Type de bien" value={d.type_bien} />
                      <Info label="Puissance" value={d.puissance} />
                      <Info label="Installation" value={d.type_installation} />
                      <Info label="Distance" value={d.distance_m ? `${d.distance_m} m` : null} />
                    </div>
                    <SuiviLead
                      id={d.id}
                      relance={d.relance_le}
                      note={d.note_suivi}
                      page={d.page_origine}
                      campagne={d.lead_campagne}
                      onSaved={rafraichir}
                    />
                    {d.notes && (
                      <p className="text-sm whitespace-pre-line border border-border rounded-lg p-4">
                        {d.notes}
                      </p>
                    )}
                    <Photos paths={d.photos} />
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </ProShell>
  );
}

type DevisLie = {
  id: string;
  numero: string;
  objet: string | null;
  statut: string;
  total_ttc: number | null;
  sent_at: string | null;
  viewed_at: string | null;
  last_viewed_at: string | null;
  view_count: number | null;
  signed_at: string | null;
  facture: { id: string; numero: string; statut: string; total_ttc: number | null } | null;
};

/** Devis proposés au client et facture issue du devis accepté, toujours visibles sur la demande. */
function DevisDeLaDemande({ devis }: { devis: DevisLie[] }) {
  if (!devis.length) {
    return (
      <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
        Aucun devis proposé à ce client pour le moment.
      </p>
    );
  }
  return (
    <div className="border-t border-border px-5 py-3">
      <h3 className="text-[11px] font-semibold text-muted-foreground">
        Devis proposés à ce client ({devis.length})
      </h3>
      <ul className="mt-2 space-y-2">
        {devis.map((v) => (
          <li
            key={v.id}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-border px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <Link
                to="/devis/$id"
                params={{ id: v.id }}
                className="font-semibold text-primary hover:underline"
              >
                {v.numero}
              </Link>
              <span className="ml-2 font-medium">{STATUT_DEVIS[v.statut] ?? v.statut}</span>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                {v.sent_at && <span>Envoyé le {dateFr(v.sent_at)}</span>}
                {v.sent_at &&
                  (v.viewed_at ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <Eye className="h-3 w-3" /> Lu par le client le {dateFr(v.last_viewed_at ?? v.viewed_at)}
                    </span>
                  ) : (
                    <span>Pas encore ouvert par le client</span>
                  ))}
                {v.signed_at && <span>Signé le {dateFr(v.signed_at)}</span>}
                {v.facture && (
                  <Link
                    to="/factures/$id"
                    params={{ id: v.facture.id }}
                    className="font-semibold text-primary hover:underline"
                  >
                    Converti en facture {v.facture.numero}
                  </Link>
                )}
              </div>
            </div>
            <span className="shrink-0 font-semibold">{euros(v.total_ttc)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Photos({ paths }: { paths: { path: string; kind: string }[] }) {
  const sign = useServerFn(getPhotoUrls);
  const urls = useQuery({
    queryKey: ["photo-urls", paths.map((p) => p.path).join("|")],
    queryFn: () => sign({ data: { paths: paths.map((p) => p.path) } }),
    enabled: paths.length > 0,
  });

  if (!paths.length) return <p className="text-xs text-muted-foreground">Aucune photo transmise.</p>;
  if (urls.isLoading) return <Loader2 className="h-4 w-4 animate-spin text-primary" />;

  return (
    <div className="grid sm:grid-cols-3 gap-4">
      {paths.map((p) => {
        const url = urls.data?.find((u) => u.path === p.path)?.url;
        return (
          <a
            key={p.path}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="block border border-border rounded-sm overflow-hidden hover:border-primary transition"
          >
            <div className="aspect-[4/3] bg-secondary/40">
              {url ? <img src={url} alt={KIND_LABEL[p.kind] ?? p.kind} className="w-full h-full object-cover" /> : null}
            </div>
            <div className="px-3 py-2 text-mono text-[11px] text-muted-foreground">
              {KIND_LABEL[p.kind] ?? p.kind}
            </div>
          </a>
        );
      })}
    </div>
  );
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="text-mono">{value || "—"}</div>
    </div>
  );
}

type DemandeLead = {
  created_at: string;
  etape: EtapeDemande;
  profil_client: string | null;
  lead_source: string | null;
};

/** Bilan du mois : nombre de demandes, clients acceptés et origine. */
function BilanLeads({ demandes }: { demandes: DemandeLead[] }) {
  const debutMois = new Date();
  debutMois.setDate(1);
  debutMois.setHours(0, 0, 0, 0);
  const mois = demandes.filter((d) => new Date(d.created_at) >= debutMois);
  const acceptees = mois.filter((d) => d.etape === "accepte" || d.etape === "facture").length;
  const attente = mois.filter((d) => d.etape === "devis_envoye" || d.etape === "devis_consulte").length;
  const pros = mois.filter((d) => d.profil_client === "professionnel").length;
  const parSource = new Map<string, number>();
  for (const d of mois) {
    const k = d.lead_source ?? "inconnu";
    parSource.set(k, (parSource.get(k) ?? 0) + 1);
  }
  const taux = mois.length ? Math.round((acceptees / mois.length) * 100) : 0;
  return (
    <section className="mb-6 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Bilan des demandes ce mois-ci</h2>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
        <Chiffre label="Demandes reçues" value={String(mois.length)} />
        <Chiffre label="Devis en attente de réponse" value={String(attente)} />
        <Chiffre label="Devis acceptés par le client" value={`${acceptees} (${taux} %)`} />
        <Chiffre label="Professionnels / particuliers" value={`${pros} / ${mois.length - pros}`} />
      </div>
      {mois.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span>Origine :</span>
          {[...parSource.entries()].map(([k, n]) => (
            <span key={k} className="rounded-full border border-border px-2 py-0.5">
              {k === "inconnu" ? "Non renseignée" : (LEAD_SOURCE_LABELS[k as LeadSource] ?? k)} : {n}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

function Chiffre({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
    </div>
  );
}

/** Date de relance + note de suivi d'un lead. */
function SuiviLead({
  id,
  relance,
  note,
  page,
  campagne,
  onSaved,
}: {
  id: string;
  relance: string | null;
  note: string | null;
  page: string | null;
  campagne: string | null;
  onSaved: () => void;
}) {
  const saveFn = useServerFn(updateSuiviDemande);
  const [date, setDate] = useState(relance ?? "");
  const [texte, setTexte] = useState(note ?? "");
  const enregistrer = useMutation({
    mutationFn: () => saveFn({ data: { id, relance_le: date || null, note_suivi: texte || null } }),
    onSuccess: onSaved,
  });
  return (
    <div className="rounded-lg border border-border p-4 space-y-3">
      <div className="text-sm font-semibold">Suivi du client</div>
      {(page || campagne) && (
        <p className="text-xs text-muted-foreground">
          {page ? `Arrivé sur la page ${page}` : ""}
          {campagne ? ` · campagne « ${campagne} »` : ""}
        </p>
      )}
      <div className="grid sm:grid-cols-[180px_1fr] gap-3">
        <label className="text-xs text-muted-foreground">
          Relancer le
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Note (appel, devis envoyé, réponse…)
          <textarea
            value={texte}
            onChange={(e) => setTexte(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground"
          />
        </label>
      </div>
      <button
        type="button"
        onClick={() => enregistrer.mutate()}
        disabled={enregistrer.isPending}
        className="rounded-full bg-primary px-3 py-1.5 text-[12px] font-bold text-primary-foreground disabled:opacity-50"
      >
        {enregistrer.isPending ? "Enregistrement…" : enregistrer.isSuccess ? "Enregistré ✓" : "Enregistrer le suivi"}
      </button>
      {enregistrer.isError && (
        <p className="text-xs text-destructive">{(enregistrer.error as Error).message}</p>
      )}
    </div>
  );
}
