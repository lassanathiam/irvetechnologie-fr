import { MaterielPartenaire } from "@/components/MaterielPartenaire";
import { TutorielPartenaire } from "@/components/TutorielPartenaire";
import { BookOpen, ScanLine, HardHat } from "lucide-react";
import { EquipePartenaire } from "@/components/EquipePartenaire";
import { DossierChantierPartenaire } from "@/components/DossierChantierPartenaire";
import { documentsPartenaire, equipePartenaire } from "@/lib/partenaires.functions";
import { NotificationsPartenaire } from "@/components/NotificationsPartenaire";
import { Bell } from "lucide-react";
import { TelechargerDossiersPartenaire } from "@/components/TelechargerDossiersPartenaire";
import { dossierPartenaireTelechargeable } from "@/lib/dossier-partenaire";
import { AgendaPartenaire } from "@/components/AgendaPartenaire";
import { cleNomEquipe, construireCarteNomsEquipe, nomEquipeUnifie } from "@/lib/centre-controle";
import { ResponsableDossierPartenaire } from "@/components/ResponsableDossierPartenaire";
import { etatIntervention } from "@/lib/agenda-partenaire";
import { rendezVousPasseNonFait } from "@/lib/echec-chantier";
import { ReseauClientBadge } from "@/components/ReseauClientBadge";
import { nomReseauClient } from "@/lib/reseau-client";
import { useEnvoiConfirme } from "@/lib/confirm-envoi";
import { metrageInclusDefaut } from "@/lib/planning.functions";
import { createFileRoute, getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Camera,
  Download,
  Loader2,
  ChevronDown,
  Lock,
  LogOut,
  MapPin,
  Maximize2,
  Package,
  Plus,
  Euro,
  LayoutDashboard,
  Activity,
  Upload,
  ArrowRight,
  X,
} from "lucide-react";
import { DocumentsPartenaire } from "@/components/DocumentsPartenaire";
import { PhotosDossierPartenaire } from "@/components/PhotosDossierPartenaire";
import { GaleriePhotosPartenaire } from "@/components/GaleriePhotosPartenaire";
import { Images } from "lucide-react";
import { InterventionsMap, type MapMarker } from "@/components/InterventionsMap";
import { BrandLogo } from "@/components/BrandLogo";
import { AdresseFields } from "@/components/AdresseFields";
import { compressImage } from "@/lib/image-compress";
import { EspaceSousTraitant } from "@/components/EspaceSousTraitant";
import {
  comptePhotosPartenaire,
  connexionPartenaire,
  creerDossierPartenaire,
  deconnexionPartenaire,
  definirPinPartenaire,
  getAccesPartenaire,
  getEspacePartenaire,
  majMaterielPartenaire,
  uploadPhotoPartenaire,
  MATERIEL_LABELS,
  MATERIEL_STATUTS,
  proposerMontantPartenaire,
  PHOTO_CATEGORIES,
  PHOTO_CATEGORIES_LABELS,
} from "@/lib/partenaires.functions";
import {
  splitDossiersByLifecycle,
} from "@/lib/partenaireDossierBuckets";
import { dossierCorrespondAuFiltre } from "@/lib/partenaireDossierFilter";


export const Route = createFileRoute("/partenaire/$token")({
  ssr: false,
  validateSearch: (s) => ({
    rubrique: typeof s["rubrique"] === "string" ? s["rubrique"] : "accueil",
    ...(typeof s["vue"] === "string" ? { vue: s["vue"] } : {}),
    ...(typeof s["nouveau"] === "string" ? { nouveau: s["nouveau"] } : {}),
    ...(typeof s["etape"] === "string" ? { etape: s["etape"] } : {}),
    ...(typeof s["periode"] === "string" ? { periode: s["periode"] } : {}),
    ...(typeof s["date_agenda"] === "string" ? { date_agenda: s["date_agenda"] } : {}),
    ...(typeof s["technicien"] === "string" ? { technicien: s["technicien"] } : {}),
    ...(typeof s["etat_agenda"] === "string" ? { etat_agenda: s["etat_agenda"] } : {}),
    ...(typeof s["dossier"] === "string" ? { dossier: s["dossier"] } : {}),
    ...(typeof s["operateur"] === "string" ? { operateur: s["operateur"] } : {}),
    ...(typeof s["materiel"] === "string" ? { materiel: s["materiel"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Espace partenaire — IRVE Technologie" },
      {
        name: "description",
        content:
          "Espace privé des partenaires IRVE Technologie : planning, fiches techniques, matériel, avancement des travaux et finances.",
      },
      { property: "og:title", content: "Espace partenaire — IRVE Technologie" },
      { property: "og:description", content: "Planning, fiches techniques, matériel, suivi des travaux et finances dans un espace privé." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: PagePartenaire,
});

const NATURE_LABELS = {
  installation: "Installation neuve",
  remplacement: "Remplacement borne",
  maintenance: "Maintenance",
} as const;

const MATERIEL_FOURNI_OPTIONS = [
  "Borne de recharge",
  "Disjoncteur différentiel",
  "Disjoncteur divisionnaire",
  "Parafoudre",
  "Interrupteur différentiel 30 mA type A/F",
  "Coffret / tableau électrique",
  "Câble d'alimentation",
  "Gaine / goulotte",
  "Délesteur / module de pilotage",
  "Pied / support de borne",
];

const INPUT =
  "mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary";

const eurosFr = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);

const cleSession = (token: string) => `partenaire-session:${token}`;

/* --------------------- Installation de l'application --------------------- */

function InstallerApp() {
  const [prompt, setPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [installee, setInstallee] = useState(false);
  const [aide, setAide] = useState(false);

  useEffect(() => {
    setInstallee(window.matchMedia("(display-mode: standalone)").matches);
    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    const w = window as Window & { __irveInvite?: Event | null };
    if (w.__irveInvite) handler(w.__irveInvite);
    const recu = () => w.__irveInvite && handler(w.__irveInvite);
    window.addEventListener("irve-invite", recu);
    return () => window.removeEventListener("irve-invite", recu);
  }, []);

  if (installee) return null;

  return (
    <section className="bg-card border border-border rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold inline-flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" /> Installer l&apos;application
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Ajoutez cet espace sur votre téléphone ou votre ordinateur : plus besoin de retrouver le
            lien, votre code à 6 chiffres suffit.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (prompt) void prompt.prompt();
            else setAide((v) => !v);
          }}
          className="bg-primary text-primary-foreground rounded-sm px-4 py-2.5 text-sm font-semibold min-h-11"
        >
          Installer
        </button>
      </div>
      {aide && !prompt && (
        <p className="text-xs text-muted-foreground mt-3">
          Sur iPhone/iPad : bouton « Partager » puis « Sur l&apos;écran d&apos;accueil ». Sur
          ordinateur : icône d&apos;installation dans la barre d&apos;adresse, ou menu du navigateur
          puis « Installer ».
        </p>
      )}
    </section>
  );
}

/* ------------------------- Accès par code à 6 chiffres ------------------------ */

function PagePartenaire() {
  const { token } = Route.useParams();
  const chargerAcces = useServerFn(getAccesPartenaire);
  const definirPin = useServerFn(definirPinPartenaire);
  const connexion = useServerFn(connexionPartenaire);

  const [session, setSession] = useState<string | null>(null);
  const [pret, setPret] = useState(false);
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    setSession(localStorage.getItem(cleSession(token)));
    setPret(true);
  }, [token]);

  const acces = useQuery({
    queryKey: ["acces-partenaire", token, session],
    queryFn: () => chargerAcces({ data: { token, session } }),
    enabled: pret,
    retry: 1,
  });

  function ouvrir(s: string) {
    localStorage.setItem(cleSession(token), s);
    setSession(s);
    setPin("");
    setPin2("");
  }

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (!/^\d{6}$/.test(pin)) {
      setErreur("Le code doit contenir 6 chiffres.");
      return;
    }
    setBusy(true);
    try {
      if (acces.data?.pin_defini) {
        const r = await connexion({ data: { token, pin } });
        ouvrir(r.session);
      } else {
        if (pin !== pin2) {
          setErreur("Les deux codes ne sont pas identiques.");
          return;
        }
        const r = await definirPin({ data: { token, pin } });
        ouvrir(r.session);
      }
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  }

  // Accès sans code : le lien a ouvert la session, on la garde sur cet appareil.
  const sessionOuverte = acces.data?.session_ouverte ?? null;
  useEffect(() => {
    if (!sessionOuverte) return;
    localStorage.setItem(cleSession(token), sessionOuverte);
    setSession(sessionOuverte);
  }, [sessionOuverte, token]);

  if (acces.isError) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-6">
        <p className="text-sm text-destructive text-center">
          Ce lien de saisie n&apos;est plus valide. Contactez IRVE Technologie.
        </p>
      </main>
    );
  }

  if (!pret || acces.isLoading || sessionOuverte) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </main>
    );
  }

  if (!acces.data?.session_valide) {
    const premiereFois = !acces.data?.pin_defini;
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-5 py-10">
        <form onSubmit={valider} className="w-full max-w-sm bg-card border border-border rounded-xl p-6 grid gap-4">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-9 w-9" />
            <div className="leading-tight">
              <p className="font-extrabold tracking-tight text-base">Espace partenaire</p>
              <p className="text-mono text-[11px] text-primary uppercase tracking-[0.14em]">
                {acces.data?.nom ?? "…"} · IRVE Technologie
              </p>
            </div>
          </div>

          <p className="text-sm text-muted-foreground inline-flex items-start gap-2">
            <Lock className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            {premiereFois
              ? "Première connexion : choisissez votre code à 6 chiffres. Il protégera vos dossiers et vos informations de facturation."
              : "Saisissez votre code à 6 chiffres pour accéder à vos dossiers."}
          </p>

          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Code à 6 chiffres</span>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              className={`${INPUT} text-center text-2xl tracking-[0.5em]`}
              placeholder="••••••"
            />
          </label>

          {premiereFois && (
            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">Confirmez le code</span>
              <input
                value={pin2}
                onChange={(e) => setPin2(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                maxLength={6}
                className={`${INPUT} text-center text-2xl tracking-[0.5em]`}
                placeholder="••••••"
              />
            </label>
          )}

          {erreur && <p className="text-sm text-destructive">{erreur}</p>}

          <button
            type="submit"
            disabled={busy}
            className="bg-primary text-primary-foreground rounded-sm px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60 min-h-11"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {premiereFois ? "Créer mon code" : "Entrer"}
          </button>

          <p className="text-xs text-muted-foreground">
            Code oublié ? Demandez sa réinitialisation à IRVE Technologie au 07 68 08 43 67.
          </p>
        </form>
      </main>
    );
  }

  return (
    <AiguillageEspace
      token={token}
      session={session!}
      onDeconnexion={() => {
        localStorage.removeItem(cleSession(token));
        setSession(null);
      }}
    />
  );
}

/** Sous-traitant → espace missions ; partenaire → espace de saisie. */
function AiguillageEspace(props: { token: string; session: string; onDeconnexion: () => void }) {
  const charger = useServerFn(getEspacePartenaire);
  const espace = useQuery({
    queryKey: ["espace-partenaire", props.token],
    queryFn: () => charger({ data: { token: props.token, session: props.session } }),
    retry: 2,
  });
  if (espace.data?.type === "sous_traitant") {
    return <EspaceSousTraitant {...props} espace={espace.data} />;
  }
  return <EspacePartenaire {...props} />;
}

function EspacePartenaire({
  token,
  session,
  onDeconnexion,
}: {
  token: string;
  session: string;
  onDeconnexion: () => void;
}) {
  const recherche = getRouteApi("/partenaire/$token").useSearch();
  const navigate = useNavigate();
  const [carteGrande, setCarteGrande] = useState(false);
  const rubriqueLue = recherche.rubrique;
  const vue = recherche.vue === 'materiel' || recherche.vue === 'finances' ? recherche.vue : 'chantiers';
  const rubrique = ['accueil', 'planning', 'imports', 'suivi', 'photos', 'stock', 'equipe', 'documents', 'notifications', 'tutoriel'].includes(rubriqueLue) ? rubriqueLue : 'accueil';
  const charger = useServerFn(getEspacePartenaire);
  const creer = useServerFn(creerDossierPartenaire);
  const envoyerPhoto = useServerFn(uploadPhotoPartenaire);
  const chargerComptes = useServerFn(comptePhotosPartenaire);
  const majMateriel = useServerFn(majMaterielPartenaire);
  const proposerMontant = useEnvoiConfirme(proposerMontantPartenaire, "Confirmer l'envoi de la proposition de montant ?");
  const deconnecter = useServerFn(deconnexionPartenaire);

  const espace = useQuery({
    queryKey: ["espace-partenaire", token],
    queryFn: () => charger({ data: { token, session } }),
    retry: 2,
    refetchInterval: 30_000,
    refetchOnWindowFocus: "always",
  });
  const lireDocuments = useServerFn(documentsPartenaire), lireEquipe = useServerFn(equipePartenaire);
  // Mêmes clés que les rubriques Imports et Équipe : une seule lecture partagée.
  const documentsChantiers = useQuery({ queryKey: ["documents-partenaire", token, session], queryFn: () => lireDocuments({ data: { token, session } }) });
  const equipeChantiers = useQuery({ queryKey: ["equipe-partenaire", token], queryFn: () => lireEquipe({ data: { token, session } }) });
  const photos = useQuery({
    queryKey: ["photos-partenaire", token],
    queryFn: () => chargerComptes({ data: { token, session } }),
    retry: 1,
  });

  const qcEquipe = useQueryClient();
  const [formOuvert, setForm] = useState(false);
  const form = formOuvert || recherche.nouveau === 'interne';
  const [interneChoisi, setInterne] = useState<boolean | null>(null);
  const interne = interneChoisi ?? recherche.nouveau === 'interne';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [rdvAPrendre, setRdvAPrendre] = useState(true);
  /** Envoi de photos en cours, sous la forme « idDossier:catégorie ». */
  const [envoi, setEnvoi] = useState<string | null>(null);
  /** Dossier dont l'état du matériel est en cours d'enregistrement. */
  const [materielBusy, setMaterielBusy] = useState<string | null>(null);
  const [materielFourni, setMaterielFourni] = useState<Record<string, number>>({});
  const [materielAutre, setMaterielAutre] = useState("");
  /** Dossier dont le montant valorisé est en cours d'envoi. */
  const [montantBusy, setMontantBusy] = useState<string | null>(null);
  /** Affichage complet d'une section (sinon limité pour éviter les longues pages). */
  const [sectionsEtendues, setSectionsEtendues] = useState<Record<string, boolean>>({});
  /** Étapes dépliées par le partenaire (repliées par défaut pour ne pas encombrer). */
  const [sectionsOuvertes, setSectionsOuvertes] = useState<Record<string, boolean>>({});
  /** Filtre texte rapide pour retrouver un chantier sans scroller toute la page. */
  const [filtreTexte, setFiltreTexte] = useState("");
  const [selectionTermines,setSelectionTermines] = useState<string[]>([]);

  async function envoyerValorisation(rendezvousId: string, e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    const montant = String(fd.get("montant_ht") ?? "").trim();
    if (!montant) {
      setError("Indiquez le montant valorisé HT.");
      return;
    }
    setError(null);
    setNotice(null);
    setMontantBusy(rendezvousId);
    try {
      await proposerMontant({
        data: {
          token,
          session,
          rendezvous_id: rendezvousId,
          montant_ht: montant,
          note: String(fd.get("note") ?? "").trim() || null,
        },
      });
      setNotice("Montant valorisé transmis à IRVE Technologie pour validation.");
      await espace.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible. Réessayez.");
    } finally {
      setMontantBusy(null);
    }
  }

  async function ajouterPhotos(
    rendezvousId: string,
    categorie: (typeof PHOTO_CATEGORIES)[number],
    fichiers: FileList | null,
  ) {
    if (!fichiers?.length) return;
    setError(null);
    setNotice(null);
    setEnvoi(`${rendezvousId}:${categorie}`);
    let ok = 0;
    try {
      for (const fichier of Array.from(fichiers).slice(0, 10)) {
        const data_url = await compressImage(fichier, 1280, 0.66);
        await envoyerPhoto({
          data: { token, session, rendezvous_id: rendezvousId, data_url, categorie },
        });
        ok++;
      }
      setNotice(
        `${ok} photo${ok > 1 ? "s" : ""} « ${PHOTO_CATEGORIES_LABELS[categorie]} » transmise${
          ok > 1 ? "s" : ""
        } à IRVE Technologie.`,
      );
      void photos.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi des photos impossible. Réessayez.");
    } finally {
      setEnvoi(null);
    }
  }

  async function changerMateriel(
    rendezvousId: string,
    statut: (typeof MATERIEL_STATUTS)[number],
  ) {
    setError(null);
    setNotice(null);
    setMaterielBusy(rendezvousId);
    try {
      await majMateriel({ data: { token, session, rendezvous_id: rendezvousId, materiel_statut: statut } });
      setNotice(`${MATERIEL_LABELS[statut]} — enregistré.`);
      await espace.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible. Réessayez.");
    } finally {
      setMaterielBusy(null);
    }
  }


  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    const fd = new FormData(formElement);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    setError(null);
    setNotice(null);
    if (get("client_nom").length < 2) {
      setError("Indiquez le nom du client.");
      return;
    }
    if (get("adresse").length < 3) {
      setError("Indiquez l'adresse du chantier.");
      return;
    }
    setBusy(true);
    try {
      const resultat = await creer({
        data: {
          token,
          session,
          client_nom: get("client_nom"),
          client_telephone: get("client_telephone") || null,
          client_email: get("client_email") || null,
          adresse: get("adresse"),
          cp_ville: get("cp_ville") || null,
          designation: get("designation") || null,
          metrage_m: get("metrage_m") || null,
          puissance_borne: get("puissance_borne") || null,
          phase_installation: get("phase_installation") || null,
          type_pose: get("type_pose") || null,
          date_debut: rdvAPrendre ? null : get("date_debut") || null,
          montant_ht: get("montant_ht"),
          notes: get("notes") || null,
          materiel_statut: (get("materiel_statut") ||
            "en_cours") as (typeof MATERIEL_STATUTS)[number],
          interne,
          nature_dossier: (get("nature_dossier") || null) as
            | "installation"
            | "remplacement"
            | "maintenance"
            | null,
          materiel_fourni: Object.entries(materielFourni)
            .filter(([, q]) => q > 0)
            .map(([libelle, quantite]) => ({ libelle, quantite }))
            .concat(
              materielAutre.trim()
                ? materielAutre
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean)
                    .map((libelle) => ({ libelle, quantite: 1 }))
                : [],
            ),
        },
      });
      if (!resultat?.ok) throw new Error("Le dossier n'a pas pu être enregistré.");
      setNotice(interne ? "Chantier interne créé. Affectez-le à un technicien dans « Équipe »." : "Dossier transmis à IRVE Technologie.");
      setForm(false);
      setInterne(null);
      void qcEquipe.invalidateQueries({ queryKey: ["equipe-partenaire", token] });
      if (recherche.nouveau) void navigate({ to: "/partenaire/$token", params: { token }, search: { rubrique: interne ? "equipe" : "planning" }, replace: true });
      setRdvAPrendre(true);
      setMaterielFourni({});
      setMaterielAutre("");
      formElement.reset();
      void espace.refetch();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Envoi impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  if (espace.isError) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center px-6">
        <p className="text-sm text-destructive text-center">
          Ce lien de saisie n'est plus valide. Contactez IRVE Technologie.
        </p>
      </main>
    );
  }

  const dossiers = espace.data?.dossiers ?? [];
  const operateurs = [...new Set(dossiers.map(d => nomReseauClient(d.reseau_client)).filter((nom): nom is string => Boolean(nom)))].sort((a,b) => a.localeCompare(b,"fr"));
  const dossiersOperateur = dossiers.filter(d => !recherche.operateur || nomReseauClient(d.reseau_client) === nomReseauClient(recherche.operateur));
  const carteEquipe = construireCarteNomsEquipe(dossiersOperateur.map(d => d.technicien));
  const cibleTechSuivi = recherche.technicien ? cleNomEquipe(nomEquipeUnifie(recherche.technicien, carteEquipe, 'Non affecté')) : '';
  const dossiersSuivi = dossiersOperateur.filter(d => (!cibleTechSuivi || cleNomEquipe(nomEquipeUnifie(d.technicien, carteEquipe, 'Non affecté'))===cibleTechSuivi) && (!recherche.dossier || d.id===recherche.dossier));
  const buckets = splitDossiersByLifecycle(dossiersSuivi);
  const dossiersProblemes = dossiersSuivi.filter(d=>d.statut!=='annule' && etatIntervention(d)==='probleme');
  const dossiersPartiels = dossiersSuivi.filter(d=>d.statut!=='annule' && etatIntervention(d)==='partiel');
  const marqueursCarte: MapMarker[] = dossiersSuivi
    .filter((d) => d.statut !== "annule" && d.lat != null && d.lng != null)
    .map((d) => ({
      id: d.id,
      lat: Number(d.lat),
      lng: Number(d.lng),
      label: d.client_nom || d.titre || "Chantier",
      sub: [d.adresse, d.cp_ville].filter(Boolean).join(" · ") || null,
      statut: d.statut,
      date: d.date_a_confirmer ? "Date à confirmer" : d.date_debut ? new Date(d.date_debut).toLocaleDateString("fr-FR") : null,
      probleme: Boolean(d.probleme),
      technicien: d.technicien ? nomEquipeUnifie(d.technicien, carteEquipe, d.technicien) : null,
      triphase: d.phase_installation === "triphase",
    }));
  const ouvrirDossierDepuisCarte = (id: string) => {
    setCarteGrande(false);
    navigate({
      to: "/partenaire/$token",
      params: { token },
      search: {
        rubrique: "suivi",
        dossier: id,
        ...(recherche.operateur ? { operateur: recherche.operateur } : {}),
      },
    });
  };
  const correspondAuFiltre = (d: (typeof dossiers)[number]) =>
    dossierCorrespondAuFiltre(d, filtreTexte);
  const dossiersAPlanifier = buckets.aPlanifier.filter(d=>etatIntervention(d)==='planifie').filter(correspondAuFiltre);
  const dossiersPlanifies = buckets.planifies.filter(d=>etatIntervention(d)==='planifie').filter(correspondAuFiltre);
  const dossiersEnCours = buckets.enCours.filter(d=>etatIntervention(d)==='encours').filter(correspondAuFiltre);
  const dossiersTerminesAFacturer = buckets.terminesAFacturer.filter(correspondAuFiltre);
  const dossiersFactures = buckets.factures.filter(correspondAuFiltre);
  const totalDossiers = dossiers.length;
  const totalFiltres =
    dossiersAPlanifier.length +
    dossiersPlanifies.length +
    dossiersEnCours.length + dossiersPartiels.filter(correspondAuFiltre).length + dossiersProblemes.filter(correspondAuFiltre).length +
    dossiersTerminesAFacturer.length +
    dossiersFactures.length;
  const dossiersParDefaut = 4;
  const terminesVisibles = dossiersSuivi.filter(d => dossierPartenaireTelechargeable(d) && correspondAuFiltre(d));
  const selectionVisible = selectionTermines.filter(id => terminesVisibles.some(d => d.id===id));

  function renderDossier(d: (typeof dossiers)[number]) {
    return (
      <li key={d.id} className="bg-card border border-border rounded-lg p-3">
        {dossierPartenaireTelechargeable(d) && <div className="mb-3 space-y-2"><label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={selectionTermines.includes(d.id)} onChange={e=>setSelectionTermines(prev=>e.target.checked?[...new Set([...prev,d.id])]:prev.filter(id=>id!==d.id))}/>Sélectionner {d.client_nom}</label><PhotosDossierPartenaire id={d.id} client={d.client_nom} token={token} session={session} nombre={photos.data?.[d.id]?.total ?? 0}/><TelechargerDossiersPartenaire ids={[d.id]} token={token} session={session}/></div>}
        <ReseauClientBadge nom={d.reseau_client} />
        <ResponsableDossierPartenaire {...d} />
        {etatIntervention(d)==='probleme' && <div className="mt-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm"><p className="font-semibold text-destructive">{d.statut==='en_pause'?'Intervention en pause':'Problème à traiter'}</p><p className="mt-1 break-words">{d.probleme_note || d.echec_motif || 'Motif non renseigné — à préciser avec l’équipe.'}</p><p className="mt-1 text-xs text-muted-foreground">À reprendre ou reprogrammer avec IRVE. Ce dossier reste visible jusqu’à sa résolution.</p></div>}
        <p className="font-medium text-sm leading-tight">
          {d.client_nom}
          {d.designation ? (
            <span className="text-muted-foreground font-normal"> — {d.designation}</span>
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {d.adresse}
            {d.cp_ville ? `, ${d.cp_ville}` : ""}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="h-3 w-3" />
            {d.date_a_confirmer
              ? "Rendez-vous à prendre"
              : new Date(d.date_debut).toLocaleString("fr-FR", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
          </span>
          {Number(d.montant_ht ?? 0) > 0 && (
            <span className="text-mono">{eurosFr(Number(d.montant_ht))} HT</span>
          )}
        </p>
        {(d.nature_dossier || (Array.isArray(d.materiel_fourni) && d.materiel_fourni.length > 0)) && (
          <p className="text-[11px] mt-2 flex flex-wrap items-center gap-1.5">
            {d.nature_dossier && (
              <span className="rounded-full border border-primary/40 px-2 py-0.5 font-semibold text-primary">
                {NATURE_LABELS[d.nature_dossier as keyof typeof NATURE_LABELS] ?? d.nature_dossier}
              </span>
            )}
            {Array.isArray(d.materiel_fourni) && d.materiel_fourni.length > 0 && (
              <span className="text-muted-foreground">
                Fourni :{" "}
                {(d.materiel_fourni as { libelle: string; quantite: number }[])
                  .map((m) => (m.quantite > 1 ? `${m.quantite}× ${m.libelle}` : m.libelle))
                  .join(", ")}
              </span>
            )}
          </p>
        )}
        <p className="text-[11px] text-mono mt-2 text-primary uppercase">
          {d.termine_at
            ? `Terminé le ${new Date(d.termine_at).toLocaleString("fr-FR")}`
            : d.statut === "en_pause"
              ? "Intervention suspendue"
              : d.demarre_at
              ? "Travaux en cours"
              : d.statut === "realise"
                ? "Réalisé"
                : d.date_a_confirmer
                  ? "En attente de planification"
                  : rendezVousPasseNonFait(d)
                    ? "À replanifier — date passée, non réalisé"
                    : "Planifié"}
        </p>
        {(d.metrage_m != null || d.puissance_borne || d.phase_installation || d.type_pose) && (
          <p className="text-[11px] text-muted-foreground mt-1 flex flex-wrap gap-x-2 gap-y-1">
            {d.metrage_m != null && <span>{Number(d.metrage_m)} m</span>}
            {d.puissance_borne && <span>{d.puissance_borne}</span>}
            {d.phase_installation && <span>{d.phase_installation}</span>}
            {d.type_pose && <span>Pose {d.type_pose.toLowerCase()}</span>}
          </p>
        )}

        <DossierChantierPartenaire d={d} token={token} session={session}
          fiches={(documentsChantiers.data?.fiches ?? []).filter((f) => f.rendezvous_id === d.id)}
          equipe={d.interne_partenaire && equipeChantiers.data ? { techniciens: equipeChantiers.data.techniciens, affecte: equipeChantiers.data.chantiers.find((c) => c.id === d.id)?.mission_technicien_id ?? null } : null} />
        <details className="mt-3 rounded-lg border border-border/70 bg-muted/20">
          <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-primary">
            Ouvrir le dossier · photos, matériel et montants
          </summary>
          <div className="border-t border-border px-3 py-3 space-y-3">
          {(d.termine_at || d.statut === "termine" || d.statut === "realise") && (
            <div>
              <p className="text-mono text-[11px] text-muted-foreground uppercase inline-flex items-center gap-1.5">
                <Euro className="h-3.5 w-3.5" /> Valorisation des travaux
              </p>
              {(d.metrage_reel_m != null || d.metrage_inclus_m != null) && (
                <p className="text-xs text-muted-foreground mt-2">
                  Métrage posé : {Number(d.metrage_reel_m ?? d.metrage_m ?? 0)} m
                  {" · "}inclus : {Number(d.metrage_inclus_m ?? metrageInclusDefaut(espace.data?.nom))} m
                  {Math.max(
                    0,
                    Number(d.metrage_reel_m ?? 0) - Number(d.metrage_inclus_m ?? metrageInclusDefaut(espace.data?.nom)),
                  ) > 0 && (
                    <span className="text-primary">
                      {" · "}
                      {Math.max(
                        0,
                        Number(d.metrage_reel_m ?? 0) - Number(d.metrage_inclus_m ?? metrageInclusDefaut(espace.data?.nom)),
                      )}{" "}
                      m supplémentaires
                    </span>
                  )}
                </p>
              )}
              {d.montant_propose_ht != null ? (
                <p className="text-xs mt-2">
                  <span className="text-mono">
                    {eurosFr(Number(d.montant_propose_ht))} HT proposé
                  </span>{" "}
                  —{" "}
                  {d.montant_valide_at ? (
                    <span className="text-primary">validé par IRVE Technologie</span>
                  ) : (
                    <span className="text-muted-foreground">en attente de validation</span>
                  )}
                </p>
              ) : null}
              <form
                onSubmit={(e) => void envoyerValorisation(d.id, e)}
                className="mt-2 grid gap-2 sm:grid-cols-[130px_1fr_auto] sm:items-end"
              >
                <label className="text-xs text-muted-foreground">
                  Montant HT (€)
                  <input
                    name="montant_ht"
                    inputMode="decimal"
                    defaultValue={
                      d.montant_propose_ht != null
                        ? String(d.montant_propose_ht)
                        : Number(d.montant_ht ?? 0) > 0
                          ? String(d.montant_ht)
                          : ""
                    }
                    className={INPUT}
                    placeholder="620"
                  />
                </label>
                <label className="text-xs text-muted-foreground">
                  Précision (plus-value, métrage…)
                  <input name="note" className={INPUT} placeholder="+ 12 m de câble" />
                </label>
                <button
                  type="submit"
                  disabled={montantBusy === d.id}
                  className="bg-primary text-primary-foreground rounded-sm px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 min-h-11"
                >
                  {montantBusy === d.id && <Loader2 className="h-4 w-4 animate-spin" />}
                  Transmettre
                </button>
              </form>
            </div>
          )}
          <div>
            <p className="text-mono text-[11px] text-muted-foreground uppercase inline-flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5" /> Matériel
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {MATERIEL_STATUTS.map((s) => {
                const actif = (d.materiel_statut ?? "en_cours") === s;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={materielBusy === d.id}
                    onClick={() => void changerMateriel(d.id, s)}
                    className={`text-xs font-semibold rounded-sm px-3 py-2.5 border min-h-11 ${
                      actif
                        ? "border-primary text-primary bg-muted"
                        : "border-border text-muted-foreground"
                    } disabled:opacity-60`}
                  >
                    {actif && <CheckCircle2 className="h-3.5 w-3.5 inline mr-1.5" />}
                    {MATERIEL_LABELS[s]}
                  </button>
                );
              })}
              {materielBusy === d.id && (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground self-center" />
              )}
            </div>
          </div>

          <div>
            <p className="text-mono text-[11px] text-muted-foreground uppercase inline-flex items-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> Photos de l&apos;étude
            </p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PHOTO_CATEGORIES.map((cat) => {
                const cle = `${d.id}:${cat}`;
                const nb = photos.data?.[d.id]?.categories?.[cat] ?? 0;
                return (
                  <label
                    key={cat}
                    className="text-sm font-semibold rounded-sm border border-border px-3 py-2.5 min-h-11 inline-flex items-center gap-2 cursor-pointer hover:border-primary hover:text-primary"
                  >
                    {envoi === cle ? (
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0" />
                    )}
                    <span className="min-w-0">
                      {PHOTO_CATEGORIES_LABELS[cat]}
                      {nb > 0 && (
                        <span className="text-mono text-[11px] text-muted-foreground font-normal">
                          {" "}
                          · {nb}
                        </span>
                      )}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={envoi !== null}
                      onChange={(e) => {
                        void ajouterPhotos(d.id, cat, e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                );
              })}
            </div>
            {(photos.data?.[d.id]?.total ?? 0) > 0 && (
              <p className="text-mono text-[11px] text-muted-foreground mt-2">
                {photos.data![d.id]!.total} photo
                {photos.data![d.id]!.total > 1 ? "s" : ""} transmise
                {photos.data![d.id]!.total > 1 ? "s" : ""} à Borne de l&apos;Ouest.
              </p>
            )}
          </div>
          </div>
        </details>
      </li>
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto max-w-7xl px-5 py-4 flex items-center gap-3">
          <BrandLogo className="h-9 w-9" />
          <div className="leading-tight min-w-0">
            <p className="font-extrabold tracking-tight text-base">Espace partenaire</p>
            <p className="text-mono text-[11px] text-primary uppercase tracking-[0.14em]">
              {espace.data?.nom ?? "…"} · IRVE Technologie
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void deconnecter({ data: { session } });
              onDeconnexion();
            }}
            className="ml-auto text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1.5 min-h-11 px-2"
          >
            <LogOut className="h-4 w-4" /> Quitter
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-6 space-y-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs text-muted-foreground">
          <p className="min-w-0">Mise à jour automatique toutes les 30 secondes.</p>
          <button type="button" disabled={espace.isFetching} onClick={() => void espace.refetch()} className="min-h-11 shrink-0 rounded-lg border border-border bg-card px-3 font-semibold text-primary disabled:opacity-50">Actualiser</button>
        </div>
        {notice && (
          <p className="text-sm text-primary inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" /> {notice}
          </p>
        )}

        <nav aria-label="Rubriques de l’espace partenaire" className="grid grid-cols-4 gap-1.5 rounded-2xl border border-border bg-card p-2 shadow-xs lg:grid-cols-10">
          {([
            ['accueil', 'Accueil', LayoutDashboard],
            ['planning', 'Planning', CalendarDays],
            ['imports', 'Imports', Upload],
            ['suivi', 'Suivi', Activity],
            ['photos', 'Photos', Images],
            ...(espace.data?.suivi_bornes ? [['stock', 'Bornes', ScanLine] as const] : []),
            ['equipe', 'Équipe', HardHat],
            ['documents', 'Finances', Euro],
            ['notifications', 'Alertes', Bell],
            ['tutoriel', 'Tutoriel', BookOpen],
          ] as const).map(([cle, titre, Icone]) => <Link key={cle} to="/partenaire/$token" params={{token}} search={{rubrique:cle}} aria-current={rubrique===cle?'page':undefined} className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center text-xs font-semibold leading-tight transition sm:text-sm lg:flex-row lg:gap-2 lg:px-3 ${rubrique===cle?(cle==='photos'?'bg-violet-600 text-white':'bg-primary text-primary-foreground'):cle==='photos'?'bg-violet-100 text-violet-800 hover:bg-violet-200':'text-muted-foreground hover:bg-muted'}`}><Icone className="size-5 shrink-0 lg:size-4"/><span className="min-w-0 break-words">{titre}</span></Link>)}
        </nav>
        <NotificationsPartenaire token={token} session={session} ouvert={rubrique==='notifications'} />
        {rubrique==='stock' && espace.data?.suivi_bornes && <MaterielPartenaire token={token} session={session} />}
        {rubrique==='equipe' && <EquipePartenaire token={token} session={session} entreprise={espace.data?.nom ?? ''} />}
        {rubrique==='tutoriel' && <TutorielPartenaire token={token} />}
        {rubrique==='accueil' && <>
          <section className="rounded-2xl border border-primary/20 bg-card p-5 sm:p-7">
            <p className="text-sm font-semibold text-primary">Votre espace de collaboration</p>
            <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">Vos chantiers, du planning au paiement.</h1>
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">Transmettez votre planning et vos fiches, suivez nos interventions et retrouvez vos attachements dans un seul espace privé.</p>
            <div className="mt-5 flex flex-wrap gap-3"><Link to="/partenaire/$token" params={{token}} search={{rubrique:'imports'}} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"><Upload className="size-4"/>Transmettre un planning ou une fiche</Link><Link to="/partenaire/$token" params={{token}} search={{rubrique:'photos'}} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-700"><Images className="size-4"/>Voir les photos des chantiers</Link><Link to="/partenaire/$token" params={{token}} search={{rubrique:'documents'}} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-sm font-semibold">Mes finances<ArrowRight className="size-4"/></Link></div>
          </section>
          <Link to="/partenaire/$token" params={{token}} search={{rubrique:'tutoriel'}} className="flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-primary"><BookOpen className="size-6 shrink-0" /><span className="min-w-0"><strong className="block text-foreground">Comment utiliser votre espace ?</strong><span className="text-sm">Suivez le tutoriel : dossier, fiches, planning interne et affectation.</span></span><ArrowRight className="ml-auto size-5 shrink-0" /></Link>
          <nav aria-label="Onglets de la vue d’ensemble" className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-card p-2">
            {([['chantiers','Chantiers',CalendarDays],['materiel','Matériel',Package],['finances','Finances',Euro]] as const).map(([cle,titre,Icone]) => <Link key={cle} to="/partenaire/$token" params={{token}} search={{rubrique:'accueil',vue:cle}} aria-current={vue===cle?'page':undefined} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold ${vue===cle?'bg-primary text-primary-foreground':'text-muted-foreground hover:bg-muted'}`}><Icone className="size-4 shrink-0"/>{titre}</Link>)}
          </nav>
          {vue==='chantiers' && <>
            <p className="text-sm text-muted-foreground">Cliquez sur une étape pour consulter les chantiers concernés.</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{([
              ['À planifier', dossiersAPlanifier.length,'planning','a-planifier'],['Planifiés',dossiersPlanifies.length,'planning','planifies'],['Interventions en cours',dossiersEnCours.length,'suivi','encours'],['Travaux terminés',buckets.terminesAFacturer.length+buckets.factures.length,'suivi','termines'],['Partiellement réalisés',dossiersPartiels.length,'suivi','partiels'],['Problèmes / pauses',dossiersProblemes.length,'suivi','problemes']
            ] as const).map(([label,valeur,destination,etape])=><Link key={label} to="/partenaire/$token" params={{token}} search={{rubrique:destination,etape,...(recherche.operateur ? {operateur:recherche.operateur} : {})}} className="rounded-xl border border-border bg-card p-4 transition hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-extrabold text-primary">{valeur}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">Voir les chantiers<ArrowRight className="size-3"/></span></Link>)}</div>
          </>}
          {vue==='materiel' && <>
            <p className="text-sm text-muted-foreground">Suivez la préparation, l’envoi, le retrait en agence et la présence sur place. Sélectionnez un état pour retrouver les dossiers.</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{MATERIEL_STATUTS.map(statut => <Link key={statut} to="/partenaire/$token" params={{token}} search={{rubrique:'accueil',vue:'materiel',materiel:statut}} aria-current={recherche.materiel===statut?'true':undefined} className={`rounded-xl border bg-card p-4 ${recherche.materiel===statut?'border-primary':'border-border hover:border-primary'}`}><p className="text-xs text-muted-foreground">{MATERIEL_LABELS[statut]}</p><p className="mt-2 text-3xl font-extrabold text-primary">{dossiers.filter(d=>(d.materiel_statut??'en_cours')===statut).length}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary">Voir les dossiers<ArrowRight className="size-3"/></span></Link>)}</div>
            <section className="space-y-3" aria-label="Dossiers par matériel"><h2 className="text-xl font-bold">{MATERIEL_LABELS[recherche.materiel as keyof typeof MATERIEL_LABELS] ?? 'Tous les états du matériel'}</h2><ul className="grid gap-3 sm:grid-cols-2">{dossiers.filter(d=>!recherche.materiel || !MATERIEL_STATUTS.includes(recherche.materiel as (typeof MATERIEL_STATUTS)[number]) || (d.materiel_statut??'en_cours')===recherche.materiel).map(renderDossier)}</ul>{!dossiers.some(d=>!recherche.materiel || (d.materiel_statut??'en_cours')===recherche.materiel) && <p className="text-sm text-muted-foreground">Aucun dossier dans cet état.</p>}</section>
          </>}
          {vue==='finances' && <DocumentsPartenaire token={token} session={session} rubrique="documents" dossiers={dossiers} />}
          <InstallerApp />
        </>}
        {rubrique==='photos' && <GaleriePhotosPartenaire dossiers={dossiers} comptes={photos.data} token={token} session={session} />}
        {(rubrique==='imports' || rubrique==='documents') && <DocumentsPartenaire token={token} session={session} rubrique={rubrique} dossiers={dossiers} />}



        {((rubrique==='accueil' && vue==='chantiers') || rubrique==='planning') && <AgendaPartenaire token={token} dossiers={dossiersOperateur} />}

        {((rubrique==='accueil' && vue==='chantiers') || rubrique==='planning' || rubrique==='suivi') && (
          <section className="rounded-xl border border-border bg-card p-4 space-y-3" aria-label="Carte des interventions">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <MapPin className="size-4 text-primary" />
                  Carte des interventions
                </h2>
                <p className="text-xs text-muted-foreground">
                  {marqueursCarte.length} chantier{marqueursCarte.length > 1 ? "s" : ""} localisé{marqueursCarte.length > 1 ? "s" : ""} — cliquez sur un repère pour ouvrir son dossier.
                </p>
              </div>
              {marqueursCarte.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCarteGrande(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary"
                >
                  <Maximize2 className="size-3.5" />
                  Carte en grand
                </button>
              )}
            </div>
            {marqueursCarte.length > 0 ? (
              !carteGrande ? (
                <InterventionsMap
                  markers={marqueursCarte}
                  onSelect={ouvrirDossierDepuisCarte}
                  height={380}
                  scrollWheelZoom
                  bases={[]}
                />
              ) : (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Carte affichée en grand écran.
                </div>
              )
            ) : (
              <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                Aucun chantier géolocalisé dans cette sélection pour le moment.
              </p>
            )}
          </section>
        )}

        {carteGrande && marqueursCarte.length > 0 && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Carte des interventions en grand écran"
            className="fixed inset-0 z-50 flex flex-col gap-3 bg-background/95 p-4 backdrop-blur-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold">
                Carte des interventions ({marqueursCarte.length} chantier{marqueursCarte.length > 1 ? "s" : ""})
              </p>
              <button
                type="button"
                onClick={() => setCarteGrande(false)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-primary"
              >
                <X className="size-4" />
                Fermer la carte
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
              <InterventionsMap
                markers={marqueursCarte}
                onSelect={ouvrirDossierDepuisCarte}
                height={760}
                scrollWheelZoom
                bases={[]}
              />
            </div>
          </div>
        )}

        {(rubrique==='planning') && (!form ? (
          <button
            type="button"
            onClick={() => {
              setForm(true);
              setNotice(null);
            }}
            className="w-full bg-primary text-primary-foreground rounded-sm px-4 py-3 text-sm font-semibold inline-flex items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" /> Nouveau dossier
          </button>
        ) : (
          <form onSubmit={submit} className="bg-card border border-border rounded-xl p-5 grid gap-4">
            <h1 className="font-semibold text-sm">Nouveau dossier d'intervention</h1>

            <fieldset className="grid grid-cols-2 gap-2" aria-label="Qui réalise le chantier ?">
              {([[false, "Confié à IRVE Technologie", "Nos techniciens interviennent"], [true, "Chantier interne", "Votre équipe intervient"]] as const).map(([valeur, titre, aide]) => (
                <button key={titre} type="button" aria-pressed={interne === valeur} onClick={() => setInterne(valeur)} className={`rounded-lg border px-3 py-2.5 text-left ${interne === valeur ? "border-primary bg-primary/10" : "border-border"}`}>
                  <span className="block text-sm font-bold">{titre}</span>
                  <span className="block text-xs text-muted-foreground">{aide}</span>
                </button>
              ))}
            </fieldset>

            <div>
              <span className="text-mono text-xs text-muted-foreground">Nature du dossier</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(Object.keys(NATURE_LABELS) as (keyof typeof NATURE_LABELS)[]).map((k) => (
                  <label key={k} className="cursor-pointer">
                    <input type="radio" name="nature_dossier" value={k} defaultChecked={k === "installation"} className="peer sr-only" />
                    <span className="block text-center text-xs font-semibold rounded-sm px-2 py-2.5 border border-border text-muted-foreground peer-checked:border-primary peer-checked:text-primary peer-checked:bg-muted">
                      {NATURE_LABELS[k]}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">Nom du client</span>
              <input name="client_nom" required className={INPUT} placeholder="M. Dupont" />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Métrage estimé (m)</span>
                <input name="metrage_m" type="number" min="0" step="0.1" inputMode="decimal" className={INPUT} placeholder="Ex. 18" />
              </label>
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Puissance de la borne</span>
                <select name="puissance_borne" defaultValue="À définir" className={INPUT}>
                  <option>3,7 kW</option><option>7,4 kW</option><option>11 kW</option><option>22 kW</option><option>À définir</option>
                </select>
              </label>
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Alimentation</span>
                <select name="phase_installation" defaultValue="À définir" className={INPUT}>
                  <option>Monophasé</option><option>Triphasé</option><option>À définir</option>
                </select>
              </label>
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Type de pose</span>
                <select name="type_pose" defaultValue="À définir" className={INPUT}>
                  <option>Intérieure</option><option>Extérieure</option><option>Sur pied</option><option>À définir</option>
                </select>
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Téléphone</span>
                <input name="client_telephone" className={INPUT} placeholder="06 12 34 56 78" />
              </label>
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Email</span>
                <input name="client_email" type="email" className={INPUT} placeholder="client@email.fr" />
              </label>
            </div>

            <AdresseFields required />

            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">
                Désignation de la prestation
              </span>
              <input
                name="designation"
                className={INPUT}
                placeholder="Pose borne 7,4 kW — maison individuelle"
              />
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">
                  Montant HT convenu (facultatif)
                </span>
                <input name="montant_ht" inputMode="decimal" className={INPUT} placeholder="480" />
              </label>
              <div>
                <span className="text-mono text-xs text-muted-foreground">Rendez-vous</span>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setRdvAPrendre(true)}
                    className={`flex-1 text-xs font-semibold rounded-sm px-3 py-2.5 border ${
                      rdvAPrendre
                        ? "border-primary text-primary bg-muted"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    À prendre
                  </button>
                  <button
                    type="button"
                    onClick={() => setRdvAPrendre(false)}
                    className={`flex-1 text-xs font-semibold rounded-sm px-3 py-2.5 border ${
                      !rdvAPrendre
                        ? "border-primary text-primary bg-muted"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    Date connue
                  </button>
                </div>
              </div>
            </div>

            {!rdvAPrendre && (
              <label className="block">
                <span className="text-mono text-xs text-muted-foreground">Date et heure du rendez-vous</span>
                <input name="date_debut" type="datetime-local" className={INPUT} />
              </label>
            )}

            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">Matériel</span>
              <select name="materiel_statut" defaultValue="en_cours" className={INPUT}>
                {MATERIEL_STATUTS.map((s) => (
                  <option key={s} value={s}>
                    {MATERIEL_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>

            <details className="rounded-lg border border-border/70 bg-muted/20">
              <summary className="cursor-pointer list-none px-3 py-2 text-xs font-semibold text-primary">
                Matériel fourni par vos soins (facultatif)
                {Object.values(materielFourni).some((q) => q > 0) &&
                  ` · ${Object.values(materielFourni).filter((q) => q > 0).length} élément(s)`}
              </summary>
              <div className="border-t border-border px-3 py-3 space-y-2">
                {MATERIEL_FOURNI_OPTIONS.map((libelle) => {
                  const q = materielFourni[libelle] ?? 0;
                  return (
                    <div key={libelle} className="flex items-center justify-between gap-2 text-sm">
                      <span className={q > 0 ? "text-foreground" : "text-muted-foreground"}>{libelle}</span>
                      <div className="flex items-center gap-1">
                        <button type="button" aria-label={`Retirer ${libelle}`} onClick={() => setMaterielFourni((m) => ({ ...m, [libelle]: Math.max(0, q - 1) }))} className="h-7 w-7 rounded-sm border border-border text-sm">−</button>
                        <span className="w-6 text-center text-mono text-xs">{q}</span>
                        <button type="button" aria-label={`Ajouter ${libelle}`} onClick={() => setMaterielFourni((m) => ({ ...m, [libelle]: q + 1 }))} className="h-7 w-7 rounded-sm border border-border text-sm">+</button>
                      </div>
                    </div>
                  );
                })}
                <input value={materielAutre} onChange={(e) => setMaterielAutre(e.target.value)} className={INPUT} placeholder="Autre matériel (séparer par des virgules)" />
              </div>
            </details>

            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">Informations complémentaires</span>
              <textarea name="notes" rows={3} className={INPUT} placeholder="Accès, étage, contraintes…" />
            </label>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="bg-primary text-primary-foreground rounded-sm px-4 py-2.5 text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />} Transmettre
              </button>
              <button
                type="button"
                onClick={() => { setForm(false); setInterne(null); if (recherche.nouveau) void navigate({ to: "/partenaire/$token", params: { token }, search: { rubrique: "planning" }, replace: true }); }}
                className="text-sm text-muted-foreground px-4 py-2.5"
              >
                Annuler
              </button>
            </div>
          </form>
        ))}

        {((rubrique==='accueil' && vue==='chantiers') || rubrique==='planning' || rubrique==='suivi') && <section className="space-y-3">
          <h2 className="text-xl font-bold">{rubrique==='planning'?'Mes rendez-vous':rubrique==='suivi'?'Avancement des travaux':'Mes chantiers'}</h2>
          <nav aria-label="Filtrer par opérateur" className="flex flex-wrap gap-2">
            <Link to="/partenaire/$token" params={{token}} search={{rubrique,vue,...(recherche.etape ? {etape:recherche.etape} : {})}} className={`rounded-lg border px-3 py-2 text-sm ${!recherche.operateur ? 'bg-primary text-primary-foreground' : 'bg-card'}`}>Tous les opérateurs</Link>
            {operateurs.map(nom => <Link key={nom} to="/partenaire/$token" params={{token}} search={{rubrique,vue,operateur:nom,...(recherche.etape ? {etape:recherche.etape} : {})}} aria-current={nomReseauClient(recherche.operateur)===nom?'true':undefined} className={`rounded-lg border px-3 py-2 text-sm ${nomReseauClient(recherche.operateur)===nom?'bg-primary text-primary-foreground':'bg-card'}`}>{nom} ({dossiers.filter(d => nomReseauClient(d.reseau_client)===nom).length})</Link>)}
          </nav>
          {(recherche.dossier || recherche.technicien) && <Link to="/partenaire/$token" params={{token}} search={{rubrique}} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary">Voir tous les chantiers de l’équipe →</Link>}
          {recherche.etape && <Link to="/partenaire/$token" params={{token}} search={{rubrique}} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary">Afficher toutes les étapes<ArrowRight className="size-4"/></Link>}
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">
              Recherche rapide (nom, opérateur, ville, adresse, téléphone)
            </span>
            <input
              value={filtreTexte}
              onChange={(e) => setFiltreTexte(e.target.value)}
              className={INPUT}
              placeholder="Ex. Dupont, Dakar, 06 12..."
            />
          </label>
          {rubrique!=='planning' && terminesVisibles.length>0 && <section aria-label="Téléchargements des dossiers de chantier" className="rounded-xl border border-primary/30 bg-primary/5 p-4 space-y-3"><h3 className="font-bold">Télécharger les dossiers de chantier</h3><p className="text-sm text-muted-foreground">Terminés, partiellement réalisés, en cours, en pause ou problématiques : PV disponibles même incomplets, photos, mètres tirés, quantités, fiches, attachements et factures. Maximum 20 chantiers par fichier.</p><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={selectionVisible.length===Math.min(20,terminesVisibles.length)} onChange={e=>setSelectionTermines(e.target.checked?terminesVisibles.slice(0,20).map(d=>d.id):[])}/>Sélectionner {Math.min(20,terminesVisibles.length)} chantier{terminesVisibles.length>1?'s':''}</label><TelechargerDossiersPartenaire ids={selectionVisible} token={token} session={session} groupe/></section>}
          {espace.isLoading ? (
            <p className="text-sm text-muted-foreground inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" /> Chargement…
            </p>
          ) : dossiers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucun dossier transmis pour le moment.</p>
          ) : totalFiltres === 0 ? (
            <p className="text-sm text-muted-foreground bg-card border border-border rounded-lg px-3 py-2">
              Aucun dossier ne correspond à votre recherche.
            </p>
          ) : (
            <div className="space-y-5">
              {[
                {
                  key: "a-planifier",
                  title: "Nouveaux à planifier",
                  hint: "Le partenaire a transmis le dossier, date à fixer par l'équipe.",
                  items: dossiersAPlanifier,
                  badgeCls: "bg-primary/10 text-primary",
                },
                {
                  key: "planifies",
                  title: "Chantiers planifiés",
                  hint: "Date intégrée, en attente de démarrage du chantier.",
                  items: dossiersPlanifies,
                  badgeCls: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
                },
                {
                  key: "encours",
                  title: "Chantiers en cours",
                  hint: "Interventions démarrées par l'équipe terrain.",
                  items: dossiersEnCours,
                  badgeCls: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                },
                {
                  key: "partiels",
                  title: "Partiellement réalisés",
                  hint: "Travaux commencés, non clôturés : une reprise reste à organiser.",
                  items: dossiersPartiels.filter(correspondAuFiltre),
                  badgeCls: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                },
                {
                  key: "problemes",
                  title: "Problèmes / pauses",
                  hint: "Motif visible par chantier ; reprise ou nouvelle date à convenir avec IRVE.",
                  items: dossiersProblemes.filter(correspondAuFiltre),
                  badgeCls: "bg-destructive/10 text-destructive",
                },
                {
                  key: "termines",
                  title: "Travaux terminés",
                  hint: "Interventions achevées par notre équipe.",
                  items: dossiersTerminesAFacturer,
                  badgeCls: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                },
                {
                  key: "factures",
                  title: "Facturés",
                  hint: "Chantiers déjà passés en facturation ou payés.",
                  items: dossiersFactures,
                  badgeCls: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
                },
              ].filter(section => (rubrique!=='planning' || ['a-planifier','planifies'].includes(section.key)) && (!recherche.etape || section.key===recherche.etape || (recherche.etape==='termines' && section.key==='factures'))).filter(section => section.items.length > 0).map((section, _i, toutes) => {
                const etendue = sectionsEtendues[section.key] === true;
                const visibles = etendue
                  ? section.items
                  : section.items.slice(0, dossiersParDefaut);
                const restants = Math.max(0, section.items.length - visibles.length);
                const ouverte = sectionsOuvertes[section.key] ?? (toutes.length === 1 || filtreTexte.trim() !== '' || recherche.etape === section.key);
                return (
                <div key={section.key} className="space-y-2">
                  <button
                    type="button"
                    aria-expanded={ouverte}
                    onClick={() => setSectionsOuvertes((prev) => ({ ...prev, [section.key]: !ouverte }))}
                    className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border bg-card p-3 text-left transition hover:border-primary ${ouverte ? 'border-primary' : 'border-border'}`}
                  >
                    <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-2xl font-extrabold ${section.badgeCls}`}>{section.items.length}</span>
                    <span className="min-w-0"><span className="block text-base font-bold">{section.title}</span><span className="block text-xs text-muted-foreground">{section.hint}</span></span>
                    <ChevronDown className={`size-5 shrink-0 text-muted-foreground transition-transform ${ouverte ? 'rotate-180' : ''}`} />
                  </button>
                  {!ouverte ? null : section.items.length === 0 ? (
                    <p className="text-xs text-muted-foreground bg-card border border-border rounded-lg px-3 py-2">
                      Aucun dossier dans cette section.
                    </p>
                  ) : (
                    <>
                      <ul className="grid gap-3">{visibles.map((d) => renderDossier(d))}</ul>
                      {section.items.length > dossiersParDefaut && (
                        <button
                          type="button"
                          onClick={() =>
                            setSectionsEtendues((prev) => ({ ...prev, [section.key]: !etendue }))
                          }
                          className="text-xs font-semibold rounded-sm border border-border px-3 py-2 hover:border-primary hover:text-primary"
                        >
                          {etendue
                            ? "Réduire la liste"
                            : `Voir ${restants} chantier${restants > 1 ? "s" : ""} de plus`}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )})}
            </div>
          )}
        </section>}
      </div>
    </main>
  );
}
