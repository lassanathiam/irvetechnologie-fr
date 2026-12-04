import { OPERATEURS_TERRAIN, operateurTerrain, texteTerrain, partiellementRealise } from "@/lib/planning-terrain";
import { detecterRetardChantier, prochainChantierTournee, type PositionGps } from "@/lib/suivi-tournee";
import { creneauTexte } from "@/lib/creneau";
import { BandeauDoublons } from "@/components/BandeauDoublons";
import { useEnvoiConfirme } from "@/lib/confirm-envoi";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type InputHTMLAttributes } from "react";
import { toast } from "sonner";
import {
  Archive,
  Search,
  ArchiveRestore,
  BellRing,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  FileCheck2,
  Euro,
  Eye,
  EyeOff,
  Flag,
  Fuel,
  LocateFixed,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  Loader2,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Route as RouteIcon,
  ListChecks,
  Trophy,
  Camera,
  ShieldCheck,
  Mail,
  Trash2,
  Upload,
  Smartphone,
  ClipboardCheck,
  Clock3,
  Navigation,
  TriangleAlert,
  Users,
} from "lucide-react";
import {
  appliquerProgramme,
  archiverRendezVous,
  createRendezVous,
  demarrerChantier,
  pauserChantier,
  affecterTechnicien,
  envoyerPropositionRdv,
  terminerChantier,
  annulerValidationChantier,
  creerNouveauPassageChantier,
  deleteRendezVous,
  listChantiersRealises,
  listPhotosChantier,
  listRendezVous,
  programmerEnsemble,
  renvoyerRetourTravaux,
  remettreAPlanifier,
  updateStatutRendezVous,
  updateAdresseRendezVous,
  updateDossierRendezVous,
  majOptionsChantier,
  validerChantier,
  updateFacturationRdv,
  type DossierRendezVousInput,
  type RendezVousInput,
} from "@/lib/planning.functions";
import { RETOUR_CATEGORIES_LABELS, metrageInclusDefaut } from "@/lib/planning.functions";
import PhotoLightbox from "@/components/PhotoLightbox";
import { ReseauClientBadge } from "@/components/ReseauClientBadge";
import { InterventionBadge, NatureInterventionField } from "@/components/InterventionChantier";
import { RubriqueChantier } from "@/components/RubriqueChantier";
import { NATURES_INTERVENTION, interventionLibelle, MATERIEL_RECUPERE, modifierReponseMateriel, reponseMateriel, type NatureIntervention } from "@/lib/chantier-intervention";
import { TriphaseBadge, TriphasePreparation } from "@/components/TriphaseBadge";
import { estChantierTriphase } from "@/lib/chantier-phase";

import {
  deleteVoirie,
  listVoirie,
  saveVoirie,
  VOIRIE_STATUTS,
  type VoirieInput,
} from "@/lib/voirie.functions";
import {
  listPartenaires,
  MATERIEL_LABELS,
} from "@/lib/partenaires.functions";
import { ProShell } from "@/components/ProShell";
import { COULEUR_PROBLEME, InterventionsMap, STATUT_COLORS, type MapMarker } from "@/components/InterventionsMap";
import { affecterMission, basesTechniciens } from "@/lib/mission-terrain.functions";
import {
  itineraireEnchaine,
  itineraireDepuisBase,
  tourneeReelle,
  trajetEntreDeuxPoints,
} from "@/lib/routing.functions";
import { deplacerChantier, libelleTroncon, mettreEnPremier } from "@/lib/ordre-chantiers";

import { AgendaMois } from "@/components/AgendaMois";
import { AdresseFields } from "@/components/AdresseFields";
import { telLien, whatsappLien, wazeLien } from "@/lib/contact-client";
import { estNoteAutoDepuisDevis } from "@/lib/devis-to-planning";
import { dureeFr, TECHNICIENS, technicienByNom } from "@/lib/geo";
import { EchecChantierDialog } from "@/components/EchecChantierDialog";
import { estEnRetardNonRealise } from "@/lib/echec-chantier";
import { chantiersVoisins, RAYON_VOISIN_KM, RAYON_VOISIN_ELARGI_KM } from "@/lib/voisins";
import { economieCarburant, groupesProximite, optimiserTournee, planifierCampagne } from "@/lib/tournee";
import { useIsMobile } from "@/hooks/use-mobile";
import RetourTravauxSheet, { type RetourTravauxRdv } from "@/components/RetourTravauxSheet";
import { ImportRdvDialog } from "@/components/ImportRdvDialog";
import { DateAvecJour } from "@/components/DateAvecJour";
import { FichesTechniquesDialog } from "@/components/FichesTechniquesDialog";
import { FichesChantier } from "@/components/FichesChantier";
import { AttachementsChantier } from "@/components/AttachementsChantier";
import { DonneurOrdreField } from "@/components/DonneurOrdreField";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pvPourReseau } from "@/lib/rapport-modeles";
import { estTotal } from "@/lib/cri-total";
import { libelleTypeChantier } from "@/lib/planning-styles";


export const Route = createFileRoute("/_authenticated/planning/")({
  validateSearch: (search: Record<string, unknown>): { rdv?: string; vue?: string } => ({
    rdv: typeof search.rdv === "string" ? search.rdv : undefined,
    vue: search.vue === "realises" ? "realises" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Planning des interventions — Espace pro Borne de l'Ouest" },
      {
        name: "description",
        content:
          "Planification des rendez-vous IRVE : adresse géolocalisée, tournées optimisées, validation de chantier et autorisations de voirie.",
      },
      { property: "og:title", content: "Planning des interventions — Borne de l’Ouest" },
      { property: "og:description", content: "Mission terrain et planification des interventions IRVE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PlanningPage,
});


const TYPES = [
  { v: "visite", l: "Visite technique" },
  { v: "installation", l: "Installation" },
  { v: "maintenance", l: "Maintenance" },
  { v: "sav", l: "SAV / dépannage" },
  { v: "controle", l: "Contrôle / conformité" },
] as const;

const STATUTS = [
  { v: "planifie", l: "Planifié" },
  { v: "confirme", l: "Confirmé" },
  { v: "en_cours", l: "Travaux en cours" },
  { v: "en_pause", l: "Partiellement réalisé" },
  { v: "termine", l: "Terminé" },
  { v: "realise", l: "Réalisé" },
  { v: "annule", l: "Annulé" },
] as const;

/** Code couleur unique pour l'état d'un chantier (badge + liseré + fond de la fiche). */
const STATUT_STYLE: Record<
  string,
  { label: string; badge: string; barre: string; point: string; fond: string }
> = {
  planifie: {
    label: "Planifié",
    badge: "bg-blue-600/15 text-blue-700 dark:text-blue-300 border-blue-600/50",
    barre: "before:bg-blue-600",
    point: "bg-blue-600",
    fond: "bg-blue-50 dark:bg-blue-600/10 border-blue-300/70 dark:border-blue-600/30",
  },
  confirme: {
    label: "Confirmé",
    badge: "bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/50",
    barre: "before:bg-sky-500",
    point: "bg-sky-500",
    fond: "bg-sky-50 dark:bg-sky-500/10 border-sky-300/70 dark:border-sky-500/30",
  },
  en_cours: {
    label: "Travaux en cours",
    badge: "bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/50",
    barre: "before:bg-violet-500",
    point: "bg-violet-500",
    fond: "bg-violet-50 dark:bg-violet-500/10 border-violet-300/70 dark:border-violet-500/30",
  },
  en_pause: {
    label: "Partiellement réalisé",
    badge: "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50",
    barre: "before:bg-amber-500",
    point: "bg-amber-500",
    fond: "bg-amber-50 dark:bg-amber-500/10 border-amber-300/70 dark:border-amber-500/30",
  },
  termine: {
    label: "Terminé",
    badge: "bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/50",
    barre: "before:bg-teal-500",
    point: "bg-teal-500",
    fond: "bg-teal-50 dark:bg-teal-500/10 border-teal-300/70 dark:border-teal-500/30",
  },
  realise: {
    label: "Réalisé",
    badge: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/50",
    barre: "before:bg-emerald-500",
    point: "bg-emerald-500",
    fond: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300/70 dark:border-emerald-500/30",
  },
  annule: {
    label: "Annulé",
    badge: "bg-destructive/20 text-destructive border-destructive/50",
    barre: "before:bg-destructive",
    point: "bg-destructive",
    fond: "bg-destructive/10 border-destructive/30",
  },
};

const styleStatut = (s?: string | null) => STATUT_STYLE[s ?? "planifie"] ?? STATUT_STYLE.planifie!;




const VOIRIE_LABEL = Object.fromEntries(VOIRIE_STATUTS.map((s) => [s.v, s.l])) as Record<
  string,
  string
>;

const dateTimeFr = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));

const dayKey = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "2-digit", month: "long" }).format(
    new Date(iso),
  );

const MAX_DOC = 8_000_000;

const FACTU_LABEL: Record<string, string> = {
  a_facturer: "à facturer",
  facture: "facturé",
  paye: "payé",
};

const TYPES_INTERVENTION = ["visite", "installation", "maintenance", "sav", "controle"] as const;
const STATUTS_DOSSIER = ["planifie", "confirme", "en_cours", "en_pause", "termine", "realise", "annule"] as const;
const ORIGINES_DOSSIER = ["direct", "sous_traitance"] as const;
const STATUTS_FACTURATION = ["a_facturer", "facture", "paye"] as const;

/** Département à partir du code postal (« 44330 Le Pallet » → « 44 »). */

function departement(cpVille?: string | null): string | null {
  const m = (cpVille ?? "").match(/\b(\d{5})\b/);
  if (!m) return null;
  const cp = m[1];
  if (cp.startsWith("97") || cp.startsWith("98")) return cp.slice(0, 3);
  if (cp.startsWith("20")) return Number(cp) < 20200 ? "2A" : "2B";
  return cp.slice(0, 2);
}

function optionValue<const T extends readonly string[]>(value: string, options: T, fallback: T[number]): T[number] {
  return options.includes(value) ? (value as T[number]) : fallback;
}

const ETIQUETTES_SUGGEREES = [
  "Borne 7,4 kW (monophasé 32A)",
  "Borne 11 kW",
  "Borne 22 kW",
  "Maison",
  "Copropriété",
  "Entreprise",
  "Tranchée",
  "Voirie",
  "Urgent",
  "SAV",
];

const normaliserEtiquettes = (etiquettes: string[]) => {
  const propres: string[] = [];
  for (const brute of etiquettes) {
    const valeur = brute.trim();
    if (!valeur) continue;
    const precedente = propres[propres.length - 1];
    const debutPuissance = precedente?.match(/^(.*\D)\s(\d+)$/i);
    const finPuissance = valeur.match(/^(\d+)\s*kW$/i);
    if (debutPuissance && finPuissance) {
      propres[propres.length - 1] = `${debutPuissance[1].trim()} ${debutPuissance[2]},${finPuissance[1]} kW`;
      continue;
    }
    propres.push(valeur);
  }
  return propres.slice(0, 12);
};

const parseEtiquettes = (v: string) =>
  normaliserEtiquettes(
    v
      .split(/,(?!\d)/)
      .map((s) => s.trim())
      .filter(Boolean),
  );


const eurosFr = (n: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
    .format(n);

function PlanningPage() {
  const isMobile = useIsMobile();
  const qc = useQueryClient();
  const fetchList = useServerFn(listRendezVous);
  const createFn = useServerFn(createRendezVous);
  const statutFn = useServerFn(updateStatutRendezVous);
  const deleteFn = useServerFn(deleteRendezVous);
  const validerFn = useServerFn(validerChantier);
  const fetchVoirie = useServerFn(listVoirie);
  const saveVoirieFn = useServerFn(saveVoirie);
  const deleteVoirieFn = useServerFn(deleteVoirie);

  const list = useQuery({ queryKey: ["rendezvous"], queryFn: () => fetchList() });
  const voirie = useQuery({ queryKey: ["voirie"], queryFn: () => fetchVoirie() });
  const recherche = Route.useSearch();
  const [active, setActive] = useState<string | null>(recherche.rdv ?? null);
  const [dossierCarte, setDossierCarte] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [panel, setPanel] = useState<{
    id: string;
    tab: "chantier" | "voirie" | "montant" | "adresse" | "date" | "dossier";
  } | null>(null);
  const [prefillDate, setPrefillDate] = useState<string>("");
  /** Dossier dont les outils de gestion sont dépliés (un seul bouton par fiche). */
  const [dossier, setDossier] = useState<string | null>(recherche.rdv ?? null);
  const [ouverts, setOuverts] = useState<Record<string, boolean>>({});
  /** Vue « Nos chantiers réalisés » (bilan du mois), ouverte depuis le tableau de bord. */
  const [vueBilan, setVueBilan] = useState(recherche.vue === "realises");
  /** Mois du bilan (AAAA-MM) ; vide = les 12 derniers mois. */
  const [moisBilan, setMoisBilan] = useState(() => new Date().toISOString().slice(0, 7));
  /** Sélection de plusieurs chantiers à programmer ensemble. */
  const [selection, setSelection] = useState<string[]>([]);
  const [modeSelection, setModeSelection] = useState(false);
  /** Mesure du temps de route réel d'un chantier vers un autre en cliquant sur la carte. */
  const [modeDistance, setModeDistance] = useState(false);
  const [cibleDistanceId, setCibleDistanceId] = useState<string | null>(null);
  const [dateGroupee, setDateGroupee] = useState("");
  const [planningComplet, setPlanningComplet] = useState(recherche.vue === "realises");
  const [detailsOuverts, setDetailsOuverts] = useState(false);
  const [plusPour, setPlusPour] = useState<string | null>(null);
  const [autresPour, setAutresPour] = useState<string | null>(null);
  useEffect(() => {
    if (!recherche.rdv) return;
    setActive(recherche.rdv);
    setDossier(recherche.rdv);
  }, [recherche.rdv]);
  const modeIntervention = !planningComplet;
  const ouvrirPlanning = () => {
    setPlanningComplet(true);
    window.requestAnimationFrame(() => document.getElementById("planning-complet")?.scrollIntoView({ block: "start" }));
  };
  const revenirMission = () => {
    setPlanningComplet(false);
    document.getElementById("mission-terrain")?.scrollIntoView({ block: "start" });
  };
  const choisirMission = (id: string) => {
    setActive(id);
    setDossier(id);
    document.getElementById("mission-terrain")?.scrollIntoView({ block: "start" });
  };
  const [mobileSections, setMobileSections] = useState({
    carte: false,
    rendezvous: false,
    agenda: false,
    trajet: false,
    programme: false,
    proches: false,
  });
  const toggleMobileSection = (section: keyof typeof mobileSections) =>
    setMobileSections((current) => ({ ...current, [section]: !current[section] }));


  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["rendezvous"] });
    qc.invalidateQueries({ queryKey: ["voirie"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const create = useMutation({
    mutationFn: (payload: RendezVousInput) => createFn({ data: payload }),
    onSuccess: () => {
      setOpen(false);
      setError(null);
      setSuggestionDepuis(Date.now() - 60_000);
      refresh();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Enregistrement impossible."),
  });

  const setStatut = useMutation({
    mutationFn: (p: { id: string; statut: string }) => statutFn({ data: p }),
    onSuccess: (res: {
      ok: boolean;
      sms?: { status: string; to?: string; reason?: string } | null;
      email?: { status: string; to?: string; reason?: string } | null;
    }) => {
      if (res?.email?.status === "sent") {
        toast.success(`Email de confirmation envoyé au client (${res.email.to ?? "adresse masquée"}).`);
      } else if (res?.email?.status === "skipped") {
        toast.message(`Email non envoyé: ${res.email.reason ?? "configuration manquante"}`);
      } else if (res?.email?.status === "failed") {
        toast.error(`Email non envoyé: ${res.email.reason ?? "erreur inconnue"}`);
      }
      if (res?.sms?.status === "sent") {
        toast.success(`SMS de confirmation envoyé au client (${res.sms.to ?? "numéro masqué"}).`);
      } else if (res?.sms?.status === "failed") {
        toast.error(`SMS non envoyé: ${res.sms.reason ?? "erreur inconnue"}`);
      }
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: refresh,
  });
  const majOptions = useMutation({
    mutationFn: (p: { id: string; retour_repartiteur?: boolean; metrage_m?: number; partenaire?: string | null; nature_dossier?: NatureIntervention | null; checklist_materiel?: Record<string, boolean>; probleme?: boolean; probleme_note?: string | null; receptionne?: boolean }) =>
      majOptionsChantier({ data: p }),
    onSuccess: refresh,
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Mise à jour impossible."),
  });
  const valider = useMutation({
    mutationFn: (p: { id: string; valide: boolean; commentaire?: string | null; par?: string | null }) =>
      validerFn({ data: p }),
    onSuccess: () => {
      setPanel(null);
      refresh();
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : "Validation impossible."),
  });
  const saveVoirieMut = useMutation({
    mutationFn: (payload: VoirieInput) => saveVoirieFn({ data: payload }),
    onSuccess: () => {
      setPanel(null);
      setError(null);
      refresh();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Enregistrement de l'autorisation impossible."),
  });
  const factuFn = useServerFn(updateFacturationRdv);
  const dossierFn = useServerFn(updateDossierRendezVous);
  const setFacturation = useMutation({
    mutationFn: (p: {
      id: string;
      origine: "direct" | "sous_traitance";
      partenaire?: string | null;
      montant_ht: number;
      tva_pct?: number;
      statut_facturation: "a_facturer" | "facture" | "paye";
      designation?: string | null;
      etiquettes?: string[];
      metrage_m?: number;
      retour_repartiteur?: boolean;
      puissance_borne?: string | null;
      phase_installation?: string | null;
      type_pose?: string | null;

    }) => factuFn({ data: p }),
    onSuccess: () => {
      setPanel(null);
      setError(null);
      refresh();
    },
    onError: (e: unknown) => setError(e instanceof Error ? e.message : "Enregistrement impossible."),
  });
  const setDossierComplet = useMutation({
    mutationFn: (payload: DossierRendezVousInput) => dossierFn({ data: payload }),
    onSuccess: (res: {
      ok: boolean;
      email?: { status: string; to?: string; reason?: string } | null;
      sms?: { status: string; to?: string; reason?: string } | null;
    }) => {
      setPanel(null);
      setError(null);
      if (res?.email?.status === "sent") {
        toast.success(`Email de confirmation envoyé au client (${res.email.to ?? "adresse masquée"}).`);
      } else if (res?.email?.status === "skipped") {
        toast.message(`Email non envoyé: ${res.email.reason ?? "configuration manquante"}`);
      } else if (res?.email?.status === "failed") {
        toast.error(`Email non envoyé: ${res.email.reason ?? "erreur inconnue"}`);
      }
      if (res?.sms?.status === "sent") {
        toast.success(`SMS de confirmation envoyé au client (${res.sms.to ?? "numéro masqué"}).`);
      } else if (res?.sms?.status === "failed") {
        toast.error(`SMS non envoyé: ${res.sms.reason ?? "erreur inconnue"}`);
      }
      refresh();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Mise à jour du dossier impossible."),
  });
  const adresseFn = useServerFn(updateAdresseRendezVous);
  const setAdresse = useMutation({
    mutationFn: (p: { id: string; adresse: string; cp_ville?: string | null }) =>
      adresseFn({ data: p }),
    onSuccess: () => {
      setPanel(null);
      setError(null);
      refresh();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Modification de l'adresse impossible."),
  });
  const removeVoirie = useMutation({
    mutationFn: (id: string) => deleteVoirieFn({ data: { id } }),
    onSuccess: refresh,
  });
  const propositionFn = useEnvoiConfirme(envoyerPropositionRdv, "Confirmer l'envoi de la proposition de rendez-vous ?");
  const proposerRdv = useMutation({
    mutationFn: (p: { id: string; relance: boolean }) => propositionFn({ data: p }),
    onSuccess: (r) => {
      refresh();
      toast.success(`Proposition envoyée à ${r.destinataire}`);
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Envoi impossible pour le moment."),
  });
  const archiveFn = useServerFn(archiverRendezVous);
  const archiver = useMutation({
    mutationFn: (p: { id: string; archive: boolean }) => archiveFn({ data: p }),
    onSuccess: refresh,
  });
  const demarrerFn = useServerFn(demarrerChantier);
  const demarrer = useMutation({
    mutationFn: (p: { id: string; demarre: boolean }) => demarrerFn({ data: p }),
    onSuccess: refresh,
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Démarrage du chantier impossible.";
      setError(msg);
      toast.error(msg);
    },
  });
  const [echecRdv, setEchecRdv] = useState<{ id: string; client_nom: string; partenaire?: string | null } | null>(null);
  const remettreFn = useServerFn(remettreAPlanifier);
  const remettre = useMutation({
    mutationFn: (id: string) => remettreFn({ data: { id } }),
    onSuccess: () => { setActive(null); setDossier(null); refresh(); toast.success("Chantier remis à planifier : fixez la nouvelle date dans le planning."); },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Action impossible."),
  });
  const affecterFn = useServerFn(affecterTechnicien);
  const affecter = useMutation({
    mutationFn: (p: { id: string; technicien: string | null }) => affecterFn({ data: p }),
    onSuccess: (_r, p) => {
      refresh();
      // Sélectionne le chantier pour redessiner le trajet depuis le domicile du nouvel intervenant.
      setActive(p.id);
      toast.success(p.technicien ? `Chantier affecté à ${p.technicien}` : "Affectation retirée");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Affectation impossible."),
  });
  const basesTechFn = useServerFn(basesTechniciens);
  const { data: techsTerrain = [] } = useQuery({
    queryKey: ["bases-techniciens"],
    queryFn: () => basesTechFn(),
    staleTime: 60_000,
  });
  const affecterMissionFn = useServerFn(affecterMission);
  const affecterDepuisCarte = useMutation({
    mutationFn: (p: { id: string; technicien_id: string | null; nom: string | null }) =>
      affecterMissionFn({ data: { id: p.id, technicien_id: p.technicien_id, tournee_id: null, ordre: 1 } }),
    onSuccess: (_r, p) => {
      refresh();
      qc.invalidateQueries({ queryKey: ["gestion-techniciens"] });
      setActive(p.id);
      toast.success(p.nom ? `Chantier affecté à ${p.nom}` : "Affectation retirée");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Affectation impossible."),
  });
  const pauserFn = useServerFn(pauserChantier);
  const pauser = useMutation({
    mutationFn: (p: { id: string; pause: boolean }) => pauserFn({ data: p }),
    onSuccess: (_r, p) => {
      // Mise en pause : on referme le chantier pour laisser place au prochain rendez-vous.
      if (p.pause) { setActive(null); setDossier(null); }
      refresh();
      toast.success(p.pause ? "Chantier partiellement réalisé. Temps arrêté, aucun email envoyé." : "Travaux repris.");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Action impossible."),
  });
  const [retourRdv, setRetourRdv] = useState<RetourTravauxRdv | null>(null);
  const terminerFn = useEnvoiConfirme(terminerChantier, "Confirmez-vous que les travaux sont terminés ? Le retour de travaux sera envoyé par email.");
  const terminer = useMutation({
    mutationFn: (p: { id: string; notifier: boolean }) => terminerFn({ data: p }),
    onSuccess: (_res, vars) => {
      refresh();
      ouvrirSuivantApresCloture(vars.id);
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Clôture du chantier impossible.";
      setError(msg);
      toast.error(msg);
    },
  });
  const annulerValidationFn = useServerFn(annulerValidationChantier);
  const annulerValidation = useMutation({
    mutationFn: (id: string) => annulerValidationFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Validation annulée : le chantier est repassé en cours.");
      setOngletMission("bloques");
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Annulation impossible."),
  });
  const nouveauPassageFn = useServerFn(creerNouveauPassageChantier);
  const nouveauPassage = useMutation({
    mutationFn: (id: string) => nouveauPassageFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Nouveau passage / TS créé dans « À venir ».");
      setOngletMission("jour");
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Création impossible."),
  });
  const renvoyerFn = useEnvoiConfirme(
    renvoyerRetourTravaux,
    "Renvoyer le dossier de ce chantier par email au donneur d'ordre et au client ? Utile après une correction de photos ou de métrage.",
  );
  const renvoyer = useMutation({
    mutationFn: (id: string) => renvoyerFn({ data: { id } }),
    onSuccess: (res) =>
      toast.success(
        res.envoyes.length
          ? `Dossier renvoyé à : ${res.envoyes.join(", ")}.`
          : "Aucun destinataire : vérifiez les emails du partenaire et du client.",
      ),
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Renvoi du dossier impossible."),
  });
  const programmeFn = useServerFn(appliquerProgramme);
  const appliquer = useMutation({
    mutationFn: (items: Array<{ id: string; date_debut: string }>) =>
      programmeFn({ data: { items } }),
    onSuccess: refresh,
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Application du programme impossible."),
  });

  /** Couleur d'identification de chaque partenaire (carte + fiches). */
  const fetchPartenaires = useServerFn(listPartenaires);
  const [importOpen, setImportOpen] = useState(false);
  const [fichesOpen, setFichesOpen] = useState(false);
  const partenaires = useQuery({
    queryKey: ["partenaires"],
    queryFn: () => fetchPartenaires(),
  });
  const couleurPartenaire = (nom?: string | null) => {
    if (!nom?.trim()) return null;
    const cible = nom.trim().toLowerCase();
    return (
      partenaires.data?.find((p) => p.nom.trim().toLowerCase() === cible)?.couleur ?? null
    );
  };

  /** Confidentialité : les montants peuvent être masqués à l'écran (chantier, clients présents). */
  const [montantsVisibles, setMontantsVisibles] = useState(true);

  /** Vue « Archives » : les chantiers clôturés sont rangés à part, sans être supprimés. */
  const [vueListe, setVueListe] = useState<"encours" | "annules" | "clotures" | "recherche">("encours");
  const vueArchives = vueListe === "clotures";
  /** Filtre par état de chantier (tout, planifié, confirmé, réalisé, annulé). */
  const [filtreStatut, setFiltreStatut] = useState<string>("tous");
  /** Filtre rapide : ne montrer que les chantiers signalés problématiques. */
  const [filtreProbleme, setFiltreProbleme] = useState(false);

  const toutes = list.data ?? [];
  /** Clôturé = rangé à la main, facturé, ou terminé + rapport/retour complet + validé (automatique). */
  const estArchiveLogique = (r: (typeof toutes)[number]) =>
    Boolean(r.archive) ||
    r.statut_facturation === "facture" ||
    r.statut_facturation === "paye" ||
    (Boolean(r.termine_at || r.statut === "termine" || r.statut === "realise") &&
      Boolean(r.retour_complete_at) &&
      Boolean(r.chantier_valide));
  /** Onglet d'un rendez-vous : annulé en priorité, puis clôturé, sinon en cours. */
  const ongletDe = (r: (typeof toutes)[number]) =>
    r.statut === "annule" ? "annules" : estArchiveLogique(r) ? "clotures" : "encours";
  const nbArchives = toutes.filter((r) => ongletDe(r) === "clotures").length;
  const nbAnnules = toutes.filter((r) => ongletDe(r) === "annules").length;
  const nbEnCours = toutes.length - nbArchives - nbAnnules;
  const [rechercheArchives, setRechercheArchives] = useState("");
  const rows = useMemo(
    () => {
      const q = rechercheArchives.trim().toLowerCase();
      const rechercheGlobale = vueListe === "recherche";
      return toutes
        .filter((r) => rechercheGlobale || ongletDe(r) === vueListe)
        .filter((r) => rechercheGlobale || filtreStatut === "tous" || r.statut === filtreStatut)
        // « Tous » : les chantiers en pause restent uniquement dans leur onglet.
        .filter((r) => rechercheGlobale || vueListe !== "encours" || filtreStatut !== "tous" || r.statut !== "en_pause")
        .filter((r) => !filtreProbleme || Boolean((r as { probleme?: boolean | null }).probleme))
        .filter((r) => {
          if (!(rechercheGlobale || vueListe === "clotures") || !q) return true;
          const texte = [r.client_nom, r.cp_ville, r.adresse, r.partenaire, r.reseau_client, r.type, r.designation, r.titre]
            .filter(Boolean).join(" ").toLowerCase();
          return q.split(/\s+/).every((m) => (/^\d{2}$/.test(m) ? departement(r.cp_ville) === m : texte.includes(m)));
        })
        .sort((a, b) => {
          // Point client et chantiers terminés / clôturés : le plus récent toujours en haut.
          if (rechercheGlobale || vueListe === "clotures" || ["termine", "realise"].includes(filtreStatut))
            return String(b.termine_at ?? b.date_debut).localeCompare(String(a.termine_at ?? a.date_debut));
          // Autres vues : planifiés par date, le plus proche en premier.
          return String(a.date_debut ?? "").localeCompare(String(b.date_debut ?? ""));
        });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list.data, vueListe, filtreStatut, filtreProbleme, rechercheArchives],
  );
  /** Chantiers en cours : toujours remontés en tête de page. */
  const enCours = useMemo(
    () => toutes.filter((r) => r.demarre_at && !r.termine_at && !estArchiveLogique(r)),
    [toutes],
  );
  /** Chantiers clôturés (validés) qui peuvent être rangés pour libérer la liste. */
  const aRanger = useMemo(
    () =>
      toutes.filter(
        (r) => !estArchiveLogique(r) && (r.statut === "termine" || r.statut === "realise"),
      ),
    [toutes],
  );
  /** Intervenant choisi sur cet appareil (compte partagé). */
  const [moiId, setMoiId] = useState<string | null>(null);
  useEffect(() => {
    setMoiId(window.localStorage.getItem("irve-intervenant"));
  }, []);
  const choisirMoi = (id: string | null) => {
    setMoiId(id);
    if (id) window.localStorage.setItem("irve-intervenant", id);
    else window.localStorage.removeItem("irve-intervenant");
    setActive(null);
  };
  const moi = TECHNICIENS.find((t) => t.id === moiId) ?? null;
  /** Strict : un chantier sans intervenant n'est affecté à personne (il va dans « À affecter »). */
  const estPourMoi = (r: { technicien?: string | null }) =>
    !moi || technicienByNom(r.technicien)?.id === moi.id;
  const chantiersDuJour = useMemo(() => {
    const maintenant = new Date();
    return toutes
      .filter((r) => {
        const date = new Date(r.date_debut);
        return (
          !estArchiveLogique(r) &&
          r.statut !== "annule" &&
          estPourMoi(r) &&
          date.getFullYear() === maintenant.getFullYear() &&
          date.getMonth() === maintenant.getMonth() &&
          date.getDate() === maintenant.getDate()
        );
      })
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toutes, moiId]);
  /** Tous les chantiers affectés à l'intervenant choisi, aujourd'hui inclus, triés par date. */
  const chantiersAVenir = useMemo(() => {
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);
    return toutes
      .filter(
        (r) =>
          !estArchiveLogique(r) &&
          r.statut !== "annule" &&
          estPourMoi(r) &&
          new Date(r.date_debut).getTime() >= debutJour.getTime(),
      )
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toutes, moiId]);

  const chantiersNonAffectes = useMemo(() => {
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);
    return toutes
      .filter(
        (r) =>
          !estArchiveLogique(r) &&
          r.statut !== "annule" &&
          !r.termine_at &&
          !technicienByNom(r.technicien) &&
          new Date(r.date_debut).getTime() >= debutJour.getTime(),
      )
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
  }, [toutes]);
  /** Mission : chantier choisi, sinon en cours, sinon le prochain non terminé de l'intervenant (même dans plusieurs jours). */
  // Un chantier en pause ne reprend jamais la place tout seul : il faut l'ouvrir depuis « Chantiers en pause ».
  const missionTerrain =
    toutes.find((r) => r.id === active) ??
    enCours.filter((r) => estPourMoi(r) && r.statut !== "en_pause")[0] ??
    chantiersAVenir.find((r) => !r.termine_at && r.statut !== "termine" && r.statut !== "en_pause") ??
    chantiersDuJour.find((r) => r.statut !== "en_pause") ??
    null;
  /** Chantiers en pause de l'intervenant, quelle que soit leur date. */
  const chantiersEnPause = toutes
    .filter((r) => r.statut === "en_pause" && !r.termine_at && !estArchiveLogique(r) && estPourMoi(r))
    .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
  /** Chantiers non réalisés dont la date est passée : ils ne disparaissent jamais de Mission terrain. */
  const chantiersEnRetard = toutes
    .filter((r) => {
      const debutJour = new Date();
      debutJour.setHours(0, 0, 0, 0);
      if (estArchiveLogique(r) || !estPourMoi(r)) return false;
      // Un chantier remis à planifier (date passée, date à confirmer) reste visible ici.
      return estEnRetardNonRealise({ ...r, date_a_confirmer: false }, debutJour);
    })
    .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
  /** Liste « à venir » sans le chantier déjà affiché ni ceux en pause (rangés à part). */
  const listeAVenir = chantiersAVenir.filter((r) => r.id !== missionTerrain?.id && r.statut !== "en_pause");
  /** Liste complète Mission terrain : pause et retards d'abord (jamais masqués), puis à venir. */
  const listeMission = [
    ...chantiersEnPause.filter((r) => r.id !== missionTerrain?.id),
    ...chantiersEnRetard.filter((r) => r.id !== missionTerrain?.id),
    ...listeAVenir,
  ];
  const [ongletMission, setOngletMission] = useState<"jour" | "bloques" | "termines">("jour");
  const [rechercheMission, setRechercheMission] = useState("");
  const [filtreOperateurMission, setFiltreOperateurMission] = useState("tous");
  const chantiersBloques = toutes.filter((r) => partiellementRealise(r) && !estArchiveLogique(r) && estPourMoi(r));
  const listeAVenirAvecRetards = [
    ...chantiersEnRetard,
    ...chantiersAVenir,
  ].filter((r, i, arr) => !partiellementRealise(r) && arr.findIndex((x) => x.id === r.id) === i);
  const chantiersTermines = toutes
    .filter((r) => estPourMoi(r) && r.statut !== "annule" && (Boolean(r.termine_at) || ["termine", "realise"].includes(r.statut)))
    // Le plus récemment terminé toujours en haut.
    .sort((a, b) => String(b.termine_at ?? b.date_debut).localeCompare(String(a.termine_at ?? a.date_debut)));
  const ongletsMission = [
    { v: "jour" as const, label: "À venir", liste: listeAVenirAvecRetards },
    { v: "bloques" as const, label: "Partiellement réalisés", liste: chantiersBloques },
    { v: "termines" as const, label: "Terminés", liste: chantiersTermines },
  ];
  /** Chantiers encore à faire des autres intervenants : jamais cachés par le choix de l'intervenant. */
  const chantiersAutresIntervenants = (() => {
    if (!moi) return [];
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);
    return toutes
      .filter((r) => {
        if (estPourMoi(r) || estArchiveLogique(r) || r.termine_at || ["annule", "termine", "realise"].includes(r.statut)) return false;
        return (
          new Date(r.date_debut).getTime() >= debutJour.getTime() ||
          r.statut === "en_pause" ||
          Boolean((r as { probleme?: boolean | null }).probleme) ||
          estEnRetardNonRealise({ ...r, date_a_confirmer: false }, debutJour)
        );
      })
      .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
  })();
  const qMission = texteTerrain(rechercheMission.trim());
  const correspondOperateurMission = (r: (typeof toutes)[number]) => filtreOperateurMission === "tous" || operateurTerrain(r.reseau_client) === filtreOperateurMission;
  const suggestionsMission = qMission ? toutes
    .filter((r) => r.statut !== "annule" && correspondOperateurMission(r))
    .filter((r) => [r.client_nom, r.cp_ville, r.adresse, r.reseau_client, operateurTerrain(r.reseau_client), r.titre, r.notes, interventionLibelle(r)].some((v) => texteTerrain(v).includes(qMission)))
    .sort((a, b) => Number(texteTerrain(b.client_nom).startsWith(qMission)) - Number(texteTerrain(a.client_nom).startsWith(qMission))) : [];
  const listeOnglet = (ongletsMission.find((o) => o.v === ongletMission)?.liste ?? []).filter(correspondOperateurMission);
  const triphasesAPreparer = toutes.filter((r) =>
    estPourMoi(r) && !estArchiveLogique(r) && !r.termine_at &&
    !["annule", "termine", "realise"].includes(r.statut) && estChantierTriphase(r),
  ).sort((a, b) => a.date_debut.localeCompare(b.date_debut));
  /** Tous les chantiers à venir non terminés (toutes affectations), pour suggérer les regroupements. */
  const aVenirTous = useMemo(() => {
    const debutJour = new Date();
    debutJour.setHours(0, 0, 0, 0);
    return toutes.filter(
      (r) =>
        !estArchiveLogique(r) &&
        r.statut !== "annule" &&
        !r.termine_at &&
        new Date(r.date_debut).getTime() >= debutJour.getTime(),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toutes]);
  const voisinsMission = useMemo(
    () => (missionTerrain ? chantiersVoisins(missionTerrain, aVenirTous) : []),
    [missionTerrain, aVenirTous],
  );
  /** Après création ou import : propose les chantiers proches des nouveaux rendez-vous. */
  const [suggestionDepuis, setSuggestionDepuis] = useState<number | null>(null);
  const suggestionsNouveaux = useMemo(() => {
    if (suggestionDepuis == null) return [];
    return toutes
      .filter((r) => new Date(r.created_at).getTime() >= suggestionDepuis)
      .map((r) => ({ rdv: r, voisins: chantiersVoisins(r, aVenirTous, 3) }))
      .filter((x) => x.voisins.length > 0);
  }, [suggestionDepuis, toutes, aVenirTous]);
  /** Bilan « Nos chantiers réalisés » (mois choisi). */
  const fetchBilan = useServerFn(listChantiersRealises);
  const bilan = useQuery({
    queryKey: ["chantiers-realises", moisBilan],
    queryFn: () => fetchBilan({ data: { mois: moisBilan } }),
    enabled: vueBilan,
  });

  /** Photos déposées par les partenaires sur le dossier ouvert. */
  const fetchPhotos = useServerFn(listPhotosChantier);
  const photosDossier = useQuery({
    queryKey: ["photos-chantier", dossier],
    queryFn: () => fetchPhotos({ data: { rendezvous_id: dossier! } }),
    enabled: Boolean(dossier),
  });
  const [photoOuverte, setPhotoOuverte] = useState<number | null>(null);

  /** Programmation groupée de plusieurs chantiers sélectionnés. */
  const groupeFn = useServerFn(programmerEnsemble);
  const programmerGroupe = useMutation({
    mutationFn: (p: { ids: string[]; date_debut: string; nuitee: boolean; technicien?: string | null }) =>
      groupeFn({ data: p }),
    onSuccess: (_res, vars) => {
      toast.success(`Tournée enregistrée (${vars.ids.length} chantiers dans l'ordre choisi).`);
      setSelection([]);
      setModeSelection(false);
      setDateGroupee("");
      refresh();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Programmation groupée impossible."),
  });

  const [cartePleinEcran, setCartePleinEcran] = useState(false);
  const [geoActive, setGeoActive] = useState(false);
  const [positionLive, setPositionLive] = useState<PositionGps | null>(null);
  const [suivantAuto, setSuivantAuto] = useState<{
    id: string;
    client_nom: string;
    trajet: { km: number; minutes: number } | null;
    depuisTournee: boolean;
  } | null>(null);
  const [horlogeMin, setHorlogeMin] = useState(() => Date.now());
  const retardsSignalesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const id = window.setInterval(() => setHorlogeMin(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!geoActive) {
      setPositionLive(null);
      return;
    }
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      toast.error("La géolocalisation n'est pas disponible sur cet appareil.");
      setGeoActive(false);
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      (pos) => setPositionLive({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        toast.error("Impossible de lire la position GPS en direct.");
        setGeoActive(false);
      },
      { enableHighAccuracy: true, maximumAge: 15_000, timeout: 15_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [geoActive]);

  const ouvrirSuivantApresCloture = (rdvId: string) => {
    const clos = rows.find((r) => r.id === rdvId);
    if (!clos) return;
    const res = prochainChantierTournee(rows, clos, positionLive);
    if (!res) return;
    setSuivantAuto({
      id: res.suivant.id,
      client_nom: res.suivant.client_nom,
      trajet: res.trajet,
      depuisTournee: res.depuisTournee,
    });
    choisirMission(res.suivant.id);
    const detailTrajet = res.trajet ? ` · ≈ ${res.trajet.km} km (${res.trajet.minutes} min)` : "";
    toast.info(`Chantier suivant ouvert : ${res.suivant.client_nom}${detailTrajet}`, { duration: 7000 });
  };

  const basculerSelection = (id: string) =>
    setSelection((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 6 ? prev : [...prev, id],
    );




  /** Technicien dont on calcule les trajets (son domicile est le point de départ). */
  const [departId, setDepartId] = useState(TECHNICIENS[0]!.id);
  const depart = TECHNICIENS.find((t) => t.id === departId) ?? TECHNICIENS[0]!;
  const voirieByRdv = useMemo(() => {
    type Row = NonNullable<typeof voirie.data>[number];
    const m = new Map<string, Row>();
    for (const v of voirie.data ?? []) if (!m.has(v.rendezvous_id)) m.set(v.rendezvous_id, v);
    return m;
  }, [voirie.data]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    const choisi = toutes.find((r) => r.id === dossierCarte);
    /** Chantiers terminés/clôturés : regroupés par partenaire pour retrouver vite chaque donneur d'ordre. */
    const parPartenaire = vueListe === "clotures";
    /** Point client : regroupé par état du chantier pour répondre vite au donneur d'ordre. */
    const parEtat = vueListe === "recherche";
    const etiquetteEtat = (r: (typeof rows)[number]) =>
      r.statut === "annule" ? "Annulés" : estArchiveLogique(r) ? "Clôturés / facturés" : r.termine_at || r.statut === "termine" || r.statut === "realise" ? "Terminés" : "En cours / à venir";
    const cleDe = (r: (typeof rows)[number]) =>
      parEtat ? etiquetteEtat(r) : parPartenaire ? (r.partenaire?.trim() || "Sans partenaire") : dayKey(r.date_debut);
    for (const r of rows) {
      if (r.id === choisi?.id) continue;
      const k = cleDe(r);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    let groupes = [...map.entries()];
    if (parEtat) {
      const ordre = ["En cours / à venir", "Terminés", "Clôturés / facturés", "Annulés"];
      groupes.sort((a, b) => ordre.indexOf(a[0]) - ordre.indexOf(b[0]));
    }
    // Groupes dans l'ordre des chantiers (le plus récent en premier).
    return choisi ? [[`${cleDe(choisi)} · Dossier sélectionné`, [choisi]] as [string, typeof rows], ...groupes] : groupes;
  }, [rows, toutes, dossierCarte, vueListe]);

  const choisirDepuisCarte = (id: string) => {
    if (modeSelection) return;
    if (modeDistance && active && id !== active) {
      setCibleDistanceId(id);
      return;
    }
    setActive(id);
    setCibleDistanceId(null);
    setDossier(id);
    setDossierCarte(id);
    setOuverts((actuels) => ({ ...actuels, [id]: true }));
    window.requestAnimationFrame(() => {
      document.getElementById(`planning-dossier-${id}`)?.scrollIntoView({ block: "start" });
    });
  };

  const points: MapMarker[] = useMemo(
    () =>
      toutes
        .filter(
          (r) =>
            r.lat != null &&
            r.lng != null &&
            r.statut !== "annule" &&
            ["planifie", "confirme", "en_cours", "en_pause"].includes(r.statut),
        )
        .map((r) => ({
          id: r.id,
          lat: Number(r.lat),
          lng: Number(r.lng),
          label: r.client_nom,
          sub: [libelleTypeChantier(r.type, r.nature_dossier), [r.adresse, r.cp_ville].filter(Boolean).join(", ")].filter(Boolean).join(" · "),
          statut: r.statut,
          probleme: (r as { probleme?: boolean | null }).probleme ?? false,
          triphase: estChantierTriphase(r as { phase_installation?: string | null }),
          couleur: couleurPartenaire(r.partenaire),
          date: `${dayKey(r.date_debut)} · ${creneauTexte(r.date_debut, r.creneau_fin, true)}`,
          technicien: r.technicien ?? null,
          trajet:
            r.distance_km != null
              ? `${Math.round(Number(r.distance_km))} km · ${dureeFr(Number(r.duree_trajet_min ?? 0))}`
              : null,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toutes, partenaires.data],
  );

  /** Chantiers à venir non annulés : base de la tournée optimisée. */
  const aVenir = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.lat != null &&
          r.lng != null &&
          r.statut !== "annule" &&
          new Date(r.date_debut).getTime() >= Date.now() - 12 * 3600e3 &&
          // Chantiers du technicien sélectionné + chantiers encore sans technicien.
          (!r.technicien?.trim() || technicienByNom(r.technicien)?.id === depart.id),
      ),
    [rows, depart.id],
  );

  const asStop = (r: (typeof rows)[number]) => ({
    id: r.id,
    lat: Number(r.lat),
    lng: Number(r.lng),
    label: r.client_nom,
    sub: r.cp_ville,
  });

  /** Chantiers regroupés par journée : une tournée ne peut concerner qu'un seul jour. */
  const joursDispo = useMemo(() => {
    const m = new Map<string, { key: string; label: string; stops: ReturnType<typeof asStop>[] }>();
    for (const r of aVenir) {
      const d = new Date(r.date_debut);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const entry = m.get(key) ?? { key, label: dayKey(r.date_debut), stops: [] };
      entry.stops.push(asStop(r));
      m.set(key, entry);
    }
    return [...m.values()].sort((a, b) => a.key.localeCompare(b.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aVenir]);

  const [jourSel, setJourSel] = useState<string | null>(null);
  const jourActif =
    (jourSel ? joursDispo.find((j) => j.key === jourSel) : undefined) ?? joursDispo[0] ?? null;
  const stopsJour = jourActif?.stops ?? [];

  const tournee = useMemo(() => optimiserTournee(stopsJour, depart), [stopsJour, depart]);

  /** Campagne sur plusieurs jours (chantiers éloignés : une nuitée sur place). */
  const [horizon, setHorizon] = useState(7);
  const [campagneOn, setCampagneOn] = useState(false);
  const campagne = useMemo(
    () =>
      campagneOn ? planifierCampagne(aVenir.map(asStop), depart, { jours: horizon }) : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campagneOn, horizon, aVenir, depart],
  );

  const grappes = useMemo(
    () => groupesProximite(aVenir.map(asStop)).filter((g) => g.length > 1),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [aVenir],
  );

  const economie = economieCarburant(Math.max(tournee.kmDirect - tournee.kmTotal, 0));

  /** Chantiers cochés dans l'ordre choisi : Départ → 1 → 2 → … → Retour (réseau routier réel). */
  const selRows = selection
    .map((id) => toutes.find((r) => r.id === id))
    .filter((r): r is (typeof rows)[number] => !!r && r.lat != null && r.lng != null);
  const enchainerFn = useServerFn(itineraireEnchaine);
  const itineraireGroupe = useQuery({
    queryKey: ["itineraire-enchaine", selRows.map((r) => r.id).join(","), depart.id],
    enabled: modeSelection && selRows.length >= 1,
    staleTime: 30 * 60_000,
    queryFn: () =>
      enchainerFn({
        data: {
          stops: selRows.map((r) => ({ id: r.id, lat: Number(r.lat), lng: Number(r.lng) })),
          base: { lat: depart.lat, lng: depart.lng },
        },
      }),
  });
  const kmEconomises = itineraireGroupe.data && !itineraireGroupe.data.indisponible
    ? Math.max(itineraireGroupe.data.kmSepares - itineraireGroupe.data.kmEnsemble, 0)
    : 0;
  const economieDeux = economieCarburant(kmEconomises);

  /** Itinéraire routier réel base → chantier sélectionné. */
  const routeFn = useServerFn(itineraireDepuisBase);
  const activeRow = toutes.find((r) => r.id === active && r.lat != null && r.lng != null);
  const cibleDistanceRow = toutes.find((r) => r.id === cibleDistanceId && r.lat != null && r.lng != null);
  const trajetEntreFn = useServerFn(trajetEntreDeuxPoints);
  const trajetEntre = useQuery({
    queryKey: ["trajet-entre", activeRow?.id, cibleDistanceRow?.id],
    enabled: Boolean(modeDistance && activeRow && cibleDistanceRow && activeRow.id !== cibleDistanceRow.id),
    staleTime: 30 * 60_000,
    queryFn: () =>
      trajetEntreFn({
        data: {
          from: { lat: Number(activeRow!.lat), lng: Number(activeRow!.lng) },
          to: { lat: Number(cibleDistanceRow!.lat), lng: Number(cibleDistanceRow!.lng) },
        },
      }),
  });
  const departTrajet = technicienByNom(activeRow?.technicien) ?? depart;
  const [avecPeage, setAvecPeage] = useState(true);
  const itineraire = useQuery({
    queryKey: ["itineraire", activeRow?.id, departTrajet.id, activeRow?.lat, activeRow?.lng],
    enabled: !!activeRow,
    staleTime: 30 * 60_000,
    queryFn: () =>
      routeFn({
        data: {
          lat: Number(activeRow!.lat),
          lng: Number(activeRow!.lng),
          base: { lat: departTrajet.lat, lng: departTrajet.lng },
        },
      }),
  });

  const trajetChoisi =
    itineraire.data && !avecPeage && itineraire.data.sansPeage
      ? itineraire.data.sansPeage
      : itineraire.data;

  /** Tournée de la journée sélectionnée, sur le réseau routier réel. */
  const tourneeFn = useServerFn(tourneeReelle);
  const tourneeStops = useMemo(() => stopsJour.slice(0, 10), [stopsJour]);
  const tourneeReel = useQuery({
    queryKey: ["tournee-reelle", depart.id, tourneeStops.map((s) => s.id).join(",")],
    enabled: tourneeStops.length > 0,
    staleTime: 30 * 60_000,
    queryFn: () =>
      tourneeFn({ data: { stops: tourneeStops, base: { lat: depart.lat, lng: depart.lng } } }),
  });

  /** Données affichées : routier réel si disponible, sinon estimation locale. */
  const tourneeAff =
    tourneeReel.data && tourneeReel.data.etapes.length
      ? {
          etapes: tourneeReel.data.etapes,
          kmTotal: tourneeReel.data.kmTotal,
          minutes: tourneeReel.data.minutes,
          kmDirect: tourneeReel.data.kmSepares,
        }
      : { ...tournee, kmDirect: tournee.kmDirect };


  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    if (!get("client_nom")) {
      setError("Merci d'indiquer le nom du client.");
      return;
    }
    if (!get("adresse")) {
      setError("Merci d'indiquer l'adresse du chantier.");
      return;
    }
    const d = new Date(get("date_debut"));
    if (Number.isNaN(d.getTime())) {
      setError("Merci d'indiquer la date et l'heure du rendez-vous.");
      return;
    }
    setError(null);
    create.mutate({
      titre: get("titre") || "Intervention",
      type: get("type") as RendezVousInput["type"],
      nature_dossier: get("nature_dossier") === "a_preciser" ? null : optionValue(get("nature_dossier"), NATURES_INTERVENTION, "autre"),
      statut: "planifie",
      client_nom: get("client_nom"),
      reseau_client: get("reseau_client") || null,
      client_telephone: get("client_telephone") || null,
      client_email: get("client_email") || null,
      adresse: get("adresse"),
      cp_ville: get("cp_ville") || null,
      date_debut: d.toISOString(),

      duree_min: Number(get("duree_min") || 120),
      creneau_fin: get("creneau_fin") || null,
      technicien: get("technicien") || null,
      notes: get("notes") || null,
      origine: (get("origine") || "direct") as "direct" | "sous_traitance",
      partenaire: get("partenaire") || null,
      montant_ht: Number(get("montant_ht") || 0),
      tva_pct: Number(get("tva_pct") || 20),
      statut_facturation: "a_facturer",
      designation: get("designation") || null,
      etiquettes: parseEtiquettes(get("etiquettes")),
      metrage_m: Number(get("metrage_m") || 0),
      puissance_borne: get("puissance_borne") || null,
      phase_installation: get("phase_installation") || null,
      type_pose: get("type_pose") || null,

    });
  }

  async function onVoirieSubmit(e: React.FormEvent<HTMLFormElement>, rdvId: string, existingId?: string) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const file = f.get("document") as File | null;
    let data_url: string | null = null;
    if (file && file.size > 0) {
      if (file.size > MAX_DOC) {
        setError("Document trop lourd (8 Mo maximum).");
        return;
      }
      data_url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
        reader.readAsDataURL(file);
      });
    }
    saveVoirieMut.mutate({
      id: existingId ?? null,
      rendezvous_id: rdvId,
      statut: (get("statut") || "en_attente") as VoirieInput["statut"],
      reference: get("reference") || null,
      autorite: get("autorite") || null,
      date_demande: get("date_demande") || null,
      date_obtention: get("date_obtention") || null,
      date_fin: get("date_fin") || null,
      notes: get("notes") || null,
      data_url,
      file_name: file && file.size > 0 ? file.name : null,
    });
  }

  return (
    <ProShell>
      {suggestionsNouveaux.length > 0 && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" role="dialog" aria-label="Chantiers à regrouper">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-card p-5 shadow-xl">
            <h2 className="text-lg font-bold">Chantiers proches à regrouper</h2>
            <p className="mt-1 text-sm text-muted-foreground">Ces nouveaux rendez-vous sont près d’autres chantiers à venir. Appelez les clients pour regrouper les déplacements.</p>
            <ul className="mt-4 space-y-4">
              {suggestionsNouveaux.map(({ rdv, voisins }) => (
                <li key={rdv.id} className="rounded-lg border border-border p-3">
                  <p className="font-bold">{rdv.client_nom} <span className="text-xs font-normal text-muted-foreground">· {new Date(rdv.date_debut).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {rdv.cp_ville}</span></p>
                  <ul className="mt-2 space-y-2">
                    {voisins.map(({ rdv: v, km }) => (
                      <li key={v.id} className="flex items-center gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate">{Math.round(km)} km — {v.client_nom} ({new Date(v.date_debut).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })})</span>
                        {telLien(v.client_telephone) && <a href={telLien(v.client_telephone) ?? undefined} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-slate-50"><Phone className="h-4 w-4" /> Appeler</a>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
            <Button className="mt-4 w-full" onClick={() => setSuggestionDepuis(null)}>J’ai noté</Button>
          </div>
        </div>
      )}
      <BandeauDoublons type="chantier" className="mx-auto mb-3 w-full max-w-full" />
      <section id="mission-terrain" className="mx-auto mb-6 w-full min-w-0 max-w-full scroll-mt-4">
        {(
          <div className="mx-auto mb-3 flex max-w-3xl flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-sm">
            <span className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Users className="h-4 w-4 shrink-0 text-primary" /> Je suis :
            </span>
            {TECHNICIENS.map((t) => (
              <Button key={t.id} size="sm" className="h-10 px-4 text-base font-bold" variant={moiId === t.id ? "default" : "outline"} aria-pressed={moiId === t.id} onClick={() => choisirMoi(t.id)}>
                {t.nom.split(" ")[0]}
              </Button>
            ))}
            <Button size="sm" className="h-10" variant={!moi ? "default" : "outline"} aria-pressed={!moi} onClick={() => choisirMoi(null)}>Tous</Button>
            <Button size="sm" variant="outline" className="ml-auto h-10 gap-1.5 font-bold" onClick={() => setCartePleinEcran(true)}>
              <Maximize2 className="h-4 w-4" /> Carte en grand
            </Button>
          </div>
        )}

        {suivantAuto && (
          <div className="mx-auto mb-3 flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
            <span>
              {suivantAuto.depuisTournee ? "Étape suivante de la tournée" : "Chantier suivant du jour"} : <strong>{suivantAuto.client_nom}</strong>
              {suivantAuto.trajet ? ` · ≈ ${suivantAuto.trajet.km} km (${suivantAuto.trajet.minutes} min)` : ""}
            </span>
            <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setSuivantAuto(null)}>OK</Button>
          </div>
        )}

        {missionTerrain && (() => {
          const retard = detecterRetardChantier(missionTerrain, new Date(horlogeMin));
          if (!retard) return null;
          if (!retardsSignalesRef.current.has(missionTerrain.id)) {
            retardsSignalesRef.current.add(missionTerrain.id);
            toast.warning(`Rappel : ${missionTerrain.client_nom} était prévu il y a ${retard.minutesRetard} min.`, { duration: 6000 });
          }
          return (
            <div className="mx-auto mb-3 flex max-w-3xl items-center gap-2 rounded-xl border border-amber-500/60 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <BellRing className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Rappel retard : intervention prévue il y a <strong>{retard.minutesRetard} min</strong> chez {missionTerrain.client_nom} (non démarrée).
              </span>
            </div>
          );
        })()}

        {(
          missionTerrain ? (
            <div className="mx-auto max-w-3xl overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              <div className="bg-slate-900 p-5 text-slate-50 dark:bg-slate-950 sm:p-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
                  <div className="min-w-0">
                    <span className="inline-flex rounded-md bg-blue-500/20 px-2 py-1 text-xs font-semibold text-blue-200">{styleStatut(missionTerrain.statut).label}</span>
                    {(missionTerrain as { tournee_ordre?: number | null }).tournee_ordre != null && (
                      <span className="ml-2 inline-flex rounded-md bg-emerald-500/25 px-2 py-1 text-xs font-bold text-emerald-200">
                        Tournée · Étape {(missionTerrain as { tournee_ordre?: number | null }).tournee_ordre}
                      </span>
                    )}
                    <InterventionBadge rdv={missionTerrain} />
                    <div className="mt-2"><TriphaseBadge phase={missionTerrain.phase_installation} /></div>
                    <div className="mt-2 flex min-w-0 items-center gap-2">{departement(missionTerrain.cp_ville) && <span className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 text-2xl font-extrabold text-slate-900">{departement(missionTerrain.cp_ville)}</span>}<h3 className="min-w-0 truncate text-xl font-bold">{missionTerrain.client_nom}</h3></div>
                    <div className="mt-3 flex items-center gap-3 rounded-xl bg-blue-600 px-4 py-3 text-slate-50"><Clock3 className="h-8 w-8 shrink-0" /><div className="min-w-0"><p className="text-2xl font-extrabold leading-tight sm:text-3xl">{creneauTexte(missionTerrain.date_debut, missionTerrain.creneau_fin, true)}</p><p className="text-base font-bold capitalize">{new Date(missionTerrain.date_debut).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}{missionTerrain.technicien ? ` · ${missionTerrain.technicien.split(" ")[0]}` : ""}</p></div></div>
                    <p className="mt-1 text-sm text-slate-300">{missionTerrain.titre}</p>
                    <ReseauClientBadge nom={missionTerrain.reseau_client} />
                    <p className="mt-1 text-sm text-slate-400">{missionTerrain.adresse}{missionTerrain.cp_ville ? `, ${missionTerrain.cp_ville}` : ""}</p>
                  </div>
                  <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-800"><MapPin className="h-6 w-6 text-slate-300" /></div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {telLien(missionTerrain.client_telephone) ? <Button asChild className="h-12 bg-emerald-600 text-base font-bold text-slate-50 hover:bg-emerald-700"><a href={telLien(missionTerrain.client_telephone) ?? undefined}><Phone /> Appeler</a></Button> : <Button variant="secondary" className="h-12" disabled><Phone /> Appeler</Button>}
                  <Button asChild variant="secondary" className="h-12"><a href={wazeLien(missionTerrain.adresse, missionTerrain.cp_ville, missionTerrain.lat, missionTerrain.lng)} target="_blank" rel="noreferrer"><Navigation /> Itinéraire</a></Button>
                </div>
              </div>

              <div className="space-y-0 p-5 sm:p-6">
                <button type="button" className="mb-5 flex min-h-12 w-full items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-4 text-left font-bold" aria-expanded={plusPour === missionTerrain.id} onClick={() => setPlusPour((v) => v === missionTerrain.id ? null : missionTerrain.id)}>
                  <span>Plus de détails <span className="block text-xs font-normal text-muted-foreground">Affectation, client, documents, à facturer, matériel, voisins</span></span>
                  {plusPour === missionTerrain.id ? <ChevronUp className="h-5 w-5 shrink-0" /> : <ChevronDown className="h-5 w-5 shrink-0" />}
                </button>
                {plusPour === missionTerrain.id && <div>
                <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-border pb-4">
                  <span className="text-sm font-semibold text-muted-foreground">Affectation :</span>
                  {TECHNICIENS.map((t) => (
                    <Button key={t.id} size="sm" variant={missionTerrain.technicien === t.nom ? "default" : "outline"} className="h-9" disabled={affecter.isPending || missionTerrain.technicien === t.nom} onClick={() => affecter.mutate({ id: missionTerrain.id, technicien: t.nom })}>
                      {t.nom.split(" ")[0]}
                    </Button>
                  ))}
                </div>
                {estChantierTriphase(missionTerrain) && <div className="mb-5"><TriphasePreparation phase={missionTerrain.phase_installation} /></div>}

                <div className="mb-5 border-b border-border pb-4" aria-label="Détails du client">
                  <button type="button" className="flex w-full items-center justify-between gap-2 rounded-lg text-left font-bold" aria-expanded={detailsOuverts} onClick={() => setDetailsOuverts((v) => !v)}>
                    <span className="flex items-center gap-2"><ClipboardCheck className="h-4 w-4 text-primary" /> Détails de l’intervention</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-semibold text-primary">
                      {detailsOuverts ? <>Fermer <ChevronUp className="h-4 w-4" /></> : <>Voir les détails <ChevronDown className="h-4 w-4" /></>}
                    </span>
                  </button>
                  {detailsOuverts && <>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      {[
                        ["Intervention", interventionLibelle(missionTerrain)],
                        ["Affecté à", missionTerrain.technicien ?? "Non affecté"],
                        ["Adresse", [missionTerrain.adresse, missionTerrain.cp_ville].filter(Boolean).join(", ")],
                        ["Téléphone", missionTerrain.client_telephone],
                        ["E-mail", missionTerrain.client_email],
                        ["Donneur d’ordre", missionTerrain.partenaire],
                        ["Travaux prévus", missionTerrain.designation],
                        ["Puissance", missionTerrain.puissance_borne],
                        ["Raccordement", missionTerrain.phase_installation],
                        ["Pose", missionTerrain.type_pose],
                        ["Métrage", missionTerrain.metrage_m ? `${missionTerrain.metrage_m} m` : null],
                      ].filter(([, valeur]) => valeur).map(([label, valeur]) => (
                        <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words font-medium">{valeur}</dd></div>
                      ))}
                    </dl>
                    {missionTerrain.etiquettes?.length > 0 && <p className="mt-3 break-words text-sm">{missionTerrain.etiquettes.join(" · ")}</p>}
                    {missionTerrain.notes && !estNoteAutoDepuisDevis(missionTerrain.notes) && <div className="mt-3"><p className="text-xs text-muted-foreground">Notes</p><p className="whitespace-pre-wrap break-words text-sm">{missionTerrain.notes}</p></div>}
                  </>}
                  <FichesChantier rendezvousId={missionTerrain.id} />
                  <AttachementsChantier rendezvousId={missionTerrain.id} />
                </div>

                <div className="mb-5 border-b border-border pb-4"><NatureInterventionField value={missionTerrain.nature_dossier} disabled={majOptions.isPending} onChange={(v) => majOptions.mutate({ id: missionTerrain.id, nature_dossier: v ? optionValue(v, NATURES_INTERVENTION, "autre") : null })} /></div>

                {(() => {
                  const inclus = Number(missionTerrain.metrage_inclus_m ?? 0) || metrageInclusDefaut(missionTerrain.partenaire);
                  const metrage = Math.max(Number(missionTerrain.metrage_m ?? 0), Number(missionTerrain.metrage_reel_m ?? 0));
                  const depasse = metrage > inclus;
                  return (
                    <RubriqueChantier key={`facturation-${missionTerrain.id}`} titre="À facturer — à cocher sur place" resume={`Forfait ${inclus} m${depasse ? ` · ${metrage - inclus} m supplémentaires` : ""}${missionTerrain.retour_repartiteur ? " · Répartiteur posé" : ""}`}>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          disabled={majOptions.isPending}
                          onClick={() => majOptions.mutate({ id: missionTerrain.id, retour_repartiteur: !missionTerrain.retour_repartiteur })}
                          className={`flex min-h-[52px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-bold ${
                            missionTerrain.retour_repartiteur
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border text-muted-foreground hover:border-primary"
                          }`}
                        >
                          <span className="text-lg">{missionTerrain.retour_repartiteur ? "☑" : "☐"}</span>
                          Répartiteur / tableau secondaire posé (65 €)
                        </button>
                        <button
                          type="button"
                          disabled={majOptions.isPending}
                          onClick={() => majOptions.mutate({ id: missionTerrain.id, metrage_m: depasse ? Math.min(metrage, inclus) : Math.max(metrage, inclus + 1) })}
                          className={`flex min-h-[52px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-bold ${
                            depasse
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border text-muted-foreground hover:border-primary"
                          }`}
                        >
                          <span className="text-lg">{depasse ? "☑" : "☐"}</span>
                          Métrage &gt; forfait ({inclus} m){metrage > 0 ? ` · ${metrage} m tirés` : ""}
                        </button>
                      </div>
                      {/ensio/i.test(missionTerrain.partenaire ?? "") && <p className="mt-3 text-sm font-semibold">Au-delà de 15 m : monophasé 3G10 à 2,50 €/m · triphasé 5G10 à 3 €/m + câble info RJ45 à 2 €/m systématiquement.</p>}
                    </RubriqueChantier>
                  );
                })()}

                {(() => {
                  const coche = (missionTerrain.checklist_materiel ?? {}) as Record<string, boolean>;
                  const oui = MATERIEL_RECUPERE.filter(([k]) => reponseMateriel(coche, k) === "oui").length;
                  const non = MATERIEL_RECUPERE.filter(([k]) => reponseMateriel(coche, k) === "non").length;
                  return <RubriqueChantier key={`materiel-${missionTerrain.id}`} titre="Matériel récupéré au dépôt / fournisseur" resume={`${oui} récupéré(s) · ${non} non récupéré(s) · ${MATERIEL_RECUPERE.length - oui - non} à vérifier`}>
                    {estChantierTriphase(missionTerrain) && <p className="mt-2 text-sm font-bold">Matériel adapté au triphasé à vérifier.</p>}
                    {Array.isArray(missionTerrain.materiel_fourni) && missionTerrain.materiel_fourni.length > 0 && <p className="mt-2 text-sm text-muted-foreground">Prévu par le donneur d’ordre : {missionTerrain.materiel_fourni.map((m) => { const item = m as { libelle?: string; quantite?: number }; return `${item.quantite ?? 1} × ${item.libelle ?? "matériel"}`; }).join(" · ")}</p>}
                    <div className="mt-3 divide-y divide-border">
                      {MATERIEL_RECUPERE.map(([k, label]) => <div key={k} role="group" aria-label={`${label} récupéré ?`} className="flex flex-wrap items-center justify-between gap-2 py-3">
                        <span className="min-w-0 text-sm font-semibold">{label}</span>
                        <div className="flex shrink-0 gap-1">
                          {([['oui', 'Oui'], ['non', 'Non'], ['inconnu', 'À vérifier']] as const).map(([v, texte]) => <Button key={v} size="sm" variant={reponseMateriel(coche, k) === v ? "default" : "outline"} aria-pressed={reponseMateriel(coche, k) === v} disabled={majOptions.isPending} onClick={() => majOptions.mutate({ id: missionTerrain.id, checklist_materiel: modifierReponseMateriel(coche, k, v) })}>{texte}</Button>)}
                        </div>
                      </div>)}
                    </div>
                  </RubriqueChantier>;
                })()}


                {voisinsMission.length > 0 && (
                  <div className="mb-5 rounded-xl border border-emerald-400/60 bg-emerald-50 p-4 dark:bg-emerald-500/10" aria-label="Chantiers proches">
                    <p className="font-bold text-emerald-800 dark:text-emerald-300">
                      <MapPin className="mr-1 inline h-4 w-4" />
                      {voisinsMission.length} chantier{voisinsMission.length > 1 ? "s" : ""} à moins de {voisinsMission[0].elargi ? RAYON_VOISIN_ELARGI_KM : RAYON_VOISIN_KM} km
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">Appelez le client pour regrouper les déplacements, même si la date ne correspond pas.</p>
                    <ul className="mt-3 space-y-2">
                      {voisinsMission.map(({ rdv: v, km }) => (
                        <li key={v.id} className="rounded-lg border border-border bg-card p-3">
                          <button type="button" className="w-full text-left" onClick={() => choisirMission(v.id)}>
                            <p className="flex min-w-0 items-center gap-2 text-sm font-bold">
                              {departement(v.cp_ville) && <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-xs font-extrabold text-slate-900">{departement(v.cp_ville)}</span>}
                              <span className="truncate">{v.client_nom}</span>
                              <span className="ml-auto shrink-0 text-emerald-700 dark:text-emerald-300">{Math.round(km)} km</span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {new Date(v.date_debut).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} · {v.cp_ville ?? v.adresse} · {v.technicien ? v.technicien.split(" ")[0] : "Non affecté"}
                            </p>
                          </button>
                          {telLien(v.client_telephone) && (
                            <a href={telLien(v.client_telephone) ?? undefined} className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-bold text-slate-50 hover:bg-emerald-700">
                              <Phone className="h-4 w-4" /> Appeler pour échanger
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                </div>}

                <EtapeMission titre="Arrivée sur site" detail={missionTerrain.demarre_at ? `Validée à ${new Date(missionTerrain.demarre_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : `${creneauTexte(missionTerrain.date_debut, missionTerrain.creneau_fin)} prévu`} etat={missionTerrain.demarre_at ? "termine" : "active"} icone={<MapPin />}>
                  {!missionTerrain.demarre_at && <Button className="mt-3 min-h-12 h-auto w-full min-w-0 whitespace-normal px-2 py-3 text-center text-sm font-bold leading-tight sm:px-4 sm:text-base" onClick={() => demarrer.mutate({ id: missionTerrain.id, demarre: true })} disabled={demarrer.isPending}><Play className="shrink-0" /><span className="min-w-0 break-words">Je suis arrivé — démarrer</span></Button>}
                  {missionTerrain.demarre_at && !missionTerrain.termine_at && <Button variant="outline" className="mt-3 min-h-11 h-auto w-full min-w-0 whitespace-normal border-destructive/40 px-2 py-3 text-center text-sm leading-tight text-destructive sm:px-4" disabled={demarrer.isPending} onClick={() => { if (window.confirm(`Annuler le démarrage des travaux chez ${missionTerrain.client_nom} ?\n\nÀ utiliser seulement si vous avez démarré par erreur. Le chantier repasse en « confirmé ».`)) demarrer.mutate({ id: missionTerrain.id, demarre: false }); }}><span className="min-w-0 break-words">Annuler les travaux démarrés par erreur</span></Button>}
                </EtapeMission>
                <EtapeMission titre={missionTerrain.type === "maintenance" ? "Maintenance, photos et contrôle" : "Matériel, photos et métrage"} detail={missionTerrain.retour_complete_at ? "Enregistré" : undefined} etat={missionTerrain.retour_complete_at ? "termine" : missionTerrain.demarre_at ? "active" : "attente"} icone={<Camera />}>
                  {missionTerrain.demarre_at && !missionTerrain.termine_at && <Button variant="outline" className="mt-3 h-12 w-full min-w-0 border-blue-300 text-base font-bold" onClick={() => setRetourRdv(missionTerrain as unknown as RetourTravauxRdv)}><Camera /> Photos</Button>}
                  {(missionTerrain.termine_at || missionTerrain.statut === "termine" || missionTerrain.statut === "realise") && <Button variant="outline" className="mt-3 h-12 w-full min-w-0 border-blue-300 text-base font-bold" onClick={() => setRetourRdv(missionTerrain as unknown as RetourTravauxRdv)}><Camera /> Corriger les photos</Button>}
                </EtapeMission>
                <EtapeMission titre="Rapport et signatures" detail="Rapport du donneur d’ordre" etat={missionTerrain.retour_complete_at ? "active" : "attente"} icone={<ClipboardCheck />}>
                  {estTotal((missionTerrain as { reseau_client?: string | null }).reseau_client) && <Button asChild className="mt-3 h-12 w-full min-w-0 text-base font-bold"><Link to="/chantier-cri-total/$rdvId" params={{ rdvId: missionTerrain.id }}><ClipboardCheck /> PV TotalEnergies (photos + débrief)</Link></Button>}
                  {!estTotal((missionTerrain as { reseau_client?: string | null }).reseau_client) && pvPourReseau((missionTerrain as { reseau_client?: string | null }).reseau_client)?.kind !== "crm" && <Button asChild variant="outline" className="mt-3 h-12 w-full min-w-0 text-base font-bold"><Link to="/chantier-rapport/$rdvId" params={{ rdvId: missionTerrain.id }}><ClipboardCheck /> Ouvrir le PV / rapport</Link></Button>}
                  {(() => { const pv = pvPourReseau((missionTerrain as { reseau_client?: string | null }).reseau_client); if (!pv) return null; return <p className="mt-2 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-center text-sm font-semibold">{pv.kind === "pv" ? `PV ${pv.cle} à faire signer en fin d'intervention` : `Pas de PV : à remplir dans ${pv.outil}`}</p>; })()}
                </EtapeMission>
                <EtapeMission titre="Clôture" detail={missionTerrain.termine_at ? "Intervention terminée" : "Finaliser et prévenir le client"} etat={missionTerrain.termine_at ? "termine" : missionTerrain.retour_complete_at ? "active" : "attente"} icone={<Flag />} dernier>
                  {missionTerrain.demarre_at && !missionTerrain.termine_at && <Button className="mt-3 min-h-14 h-auto w-full min-w-0 whitespace-normal bg-teal-600 px-3 py-3 text-center text-sm font-bold leading-tight text-slate-50 hover:bg-teal-700 sm:text-base" onClick={() => terminer.mutate({ id: missionTerrain.id, notifier: true })} disabled={terminer.isPending || !missionTerrain.retour_complete_at}><Flag className="shrink-0" /> <span className="min-w-0">Terminer et prévenir le client</span></Button>}
                  {missionTerrain.demarre_at && !missionTerrain.termine_at && (missionTerrain.statut === "en_pause"
                    ? <Button variant="outline" className="mt-3 min-h-12 h-auto w-full min-w-0 whitespace-normal border-amber-500 px-3 py-3 text-center text-sm font-bold leading-tight text-amber-700 dark:text-amber-300" disabled={pauser.isPending} onClick={() => pauser.mutate({ id: missionTerrain.id, pause: false })}><Play className="shrink-0" /> <span className="min-w-0">Reprendre les travaux</span></Button>
                    : <Button variant="outline" className="mt-3 min-h-12 h-auto w-full min-w-0 whitespace-normal border-amber-500 px-3 py-3 text-center text-sm font-bold leading-tight text-amber-700 dark:text-amber-300" disabled={pauser.isPending} onClick={() => { if (window.confirm(`Arrêter les travaux partiellement réalisés chez ${missionTerrain.client_nom} ?\n\nLe temps de travail s’arrête. Aucun email ne sera envoyé. Photos et métrage sont conservés dans Partiellement réalisés.`)) pauser.mutate({ id: missionTerrain.id, pause: true }); }}><Pause className="shrink-0" /> <span className="min-w-0">Travaux partiellement réalisés — arrêter</span></Button>)}
                  {missionTerrain.statut === "en_pause" && <p className="mt-2 text-xs font-semibold text-amber-700 dark:text-amber-300">Partiellement réalisé — temps arrêté, aucun retour envoyé.</p>}
                  {(missionTerrain.statut === "termine" || missionTerrain.statut === "realise" || missionTerrain.receptionne_at) && (
                    <Button variant="outline" className={`mt-3 min-h-12 h-auto w-full whitespace-normal font-bold ${missionTerrain.receptionne_at ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "border-2 border-emerald-500 text-emerald-700 dark:text-emerald-300"}`} disabled={majOptions.isPending} onClick={() => { const recu = Boolean(missionTerrain.receptionne_at); if (recu && !window.confirm(`Retirer la réception du chantier de ${missionTerrain.client_nom} ?`)) return; majOptions.mutate({ id: missionTerrain.id, receptionne: !recu }, { onSuccess: () => toast.success(recu ? "Réception retirée" : "Chantier réceptionné") }); }}>
                      <CheckCircle2 /> {missionTerrain.receptionne_at ? `Réceptionné le ${new Date(missionTerrain.receptionne_at).toLocaleDateString("fr-FR")} — annuler` : "Réceptionner ce chantier (validé par le client)"}
                    </Button>
                  )}
                  {(missionTerrain.termine_at || missionTerrain.statut === "termine" || missionTerrain.statut === "realise") && (
                    <div className="mt-3 grid gap-2">
                      <Button variant="outline" className="min-h-11 h-auto w-full whitespace-normal border-destructive/40 text-sm font-bold text-destructive" disabled={annulerValidation.isPending} onClick={() => { if (window.confirm(`Annuler la validation du chantier de ${missionTerrain.client_nom} ?\n\nLe chantier repassera en cours pour corriger les photos puis revalider.`)) annulerValidation.mutate(missionTerrain.id); }}>
                        Annuler la validation (repasser en cours)
                      </Button>
                      <Button variant="outline" className="min-h-11 h-auto w-full whitespace-normal border-primary/50 text-sm font-bold text-primary" disabled={nouveauPassage.isPending} onClick={() => { if (window.confirm(`Créer un nouveau passage / TS pour ${missionTerrain.client_nom} ?\n\nLes anciennes photos restent sur le chantier terminé et seul ce nouveau retour de travaux sera envoyé.`)) nouveauPassage.mutate(missionTerrain.id); }}>
                        Nouveau passage / TS (sans renvoyer l'ancien retour)
                      </Button>
                    </div>
                  )}
                  <button type="button" className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg border border-border py-2 text-sm font-semibold text-muted-foreground" aria-expanded={autresPour === missionTerrain.id} onClick={() => setAutresPour((v) => v === missionTerrain.id ? null : missionTerrain.id)}>
                    {autresPour === missionTerrain.id ? <>Masquer les autres actions <ChevronUp className="h-4 w-4" /></> : <>Un souci ? Autres actions <ChevronDown className="h-4 w-4" /></>}
                  </button>
                  {autresPour === missionTerrain.id && <>
                  <Button variant="outline" className={`mt-3 min-h-12 h-auto w-full min-w-0 whitespace-normal px-3 py-3 text-center text-sm font-bold leading-tight ${(missionTerrain as { probleme?: boolean | null }).probleme ? "border-red-600 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300" : "border-red-300 text-red-600 dark:text-red-400"}`} disabled={majOptions.isPending} onClick={() => { const actif = Boolean((missionTerrain as { probleme?: boolean | null }).probleme); if (actif) { if (window.confirm(`Retirer le signalement « problématique » du chantier de ${missionTerrain.client_nom} ?`)) majOptions.mutate({ id: missionTerrain.id, probleme: false }); } else { const note = window.prompt(`Signaler le chantier de ${missionTerrain.client_nom} comme problématique / non conforme.\n\nDécrivez le problème (facultatif) :`); if (note !== null) majOptions.mutate({ id: missionTerrain.id, probleme: true, probleme_note: note || null }); } }}><TriangleAlert className="shrink-0" /> <span className="min-w-0">{(missionTerrain as { probleme?: boolean | null }).probleme ? "Chantier problématique — retirer le signalement" : "Signaler un problème sur ce chantier"}</span></Button>
                  {!missionTerrain.termine_at && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <Button className="min-h-12 h-auto whitespace-normal bg-red-600 font-bold text-slate-50 hover:bg-red-700" onClick={() => setEchecRdv(missionTerrain)}><TriangleAlert /> Chantier non réalisé — envoyer le rapport</Button>
                      <Button variant="outline" className="min-h-12 h-auto whitespace-normal font-bold" disabled={remettre.isPending} onClick={() => { if (window.confirm(`Remettre le chantier de ${missionTerrain.client_nom} à planifier (date à fixer) ?`)) remettre.mutate(missionTerrain.id); }}>Remettre à planifier</Button>
                    </div>
                  )}
                  </>}
                  {Boolean((missionTerrain as { probleme?: boolean | null }).probleme) && (missionTerrain as { probleme_note?: string | null }).probleme_note && <p className="mt-2 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{(missionTerrain as { probleme_note?: string | null }).probleme_note}</p>}
                </EtapeMission>
              </div>

              {chantiersDuJour.length > 1 && <div className="border-t border-border bg-muted/40 p-4"><p className="mb-2 text-xs font-semibold text-muted-foreground">Autres interventions aujourd’hui</p><div className="flex gap-2 overflow-x-auto">{chantiersDuJour.filter((r) => r.id !== missionTerrain.id).map((r) => <Button key={r.id} variant="outline" className="h-11 shrink-0" onClick={() => choisirMission(r.id)}><Clock3 /> {creneauTexte(r.date_debut, r.creneau_fin, true)} · {r.client_nom}</Button>)}</div></div>}
            </div>
          ) : <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center"><CalendarClock className="mx-auto h-8 w-8 text-muted-foreground" /><p className="mt-3 font-bold">Aucun chantier à venir</p><p className="mt-1 text-sm text-muted-foreground">Consultez « Voir tout le planning » pour les autres rendez-vous.</p></div>
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-xl font-bold"><Smartphone className="h-5 w-5 text-primary" /> Mission terrain</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" className="h-auto min-h-10" onClick={() => { setPlanningComplet(true); setOpen(true); }}>
              <Plus className="h-4 w-4" /> Planifier
            </Button>
            <Button variant="outline" size="sm" className="h-auto min-h-10" onClick={() => setImportOpen(true)}>
              <FileUp className="h-4 w-4" /> Importer
            </Button>
            <Button variant="outline" size="sm" className="h-auto min-h-10 whitespace-normal" onClick={() => planningComplet ? revenirMission() : ouvrirPlanning()} aria-expanded={planningComplet} aria-controls="planning-complet">
              {planningComplet ? <Smartphone /> : <CalendarClock />}
              {planningComplet ? "Revenir à Mission terrain" : "Voir tout le planning"}
            </Button>
          </div>
        </div>

        <div className="sticky top-0 z-20 mx-auto mb-3 max-w-3xl rounded-xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={rechercheMission}
                onChange={(e) => setRechercheMission(e.target.value)}
                placeholder="Nom, opérateur, ville, dossier…"
                aria-label="Rechercher un chantier"
                className="h-11 pl-9 pr-9"
              />
              {rechercheMission && (
                <button
                  type="button"
                  onClick={() => setRechercheMission("")}
                  aria-label="Effacer la recherche"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-muted-foreground hover:text-foreground"
                >
                  ✕
                </button>
              )}
            </div>
            <span className="shrink-0 rounded-lg bg-primary/10 px-2.5 py-2 text-xs font-bold text-primary">
              {qMission ? suggestionsMission.length : listeOnglet.length} dossier{(qMission ? suggestionsMission.length : listeOnglet.length) > 1 ? "s" : ""}
            </span>
          </div>
          {qMission && (
            <div className="mt-2 max-h-64 overflow-y-auto border-t border-border" aria-label="Suggestions de chantiers">
              <p className="py-2 text-xs text-muted-foreground">{suggestionsMission.length} résultat{suggestionsMission.length > 1 ? "s" : ""}</p>
              {suggestionsMission.map((r) => (
                <Button key={r.id} variant="ghost" className="h-auto min-h-12 w-full justify-start whitespace-normal border-b border-border py-2 text-left" onClick={() => { choisirMission(r.id); setRechercheMission(""); }}>
                  <span className="min-w-0"><span className="block font-bold">{r.client_nom}</span><span className="block text-xs text-muted-foreground">{operateurTerrain(r.reseau_client)} · {r.cp_ville} · {styleStatut(r.statut).label}</span></span>
                </Button>
              ))}
              {!suggestionsMission.length && <p className="py-2 text-sm text-muted-foreground">Aucun chantier trouvé.</p>}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Filtrer par opérateur">
            {["tous", ...OPERATEURS_TERRAIN].map((v) => (
              <Button key={v} size="sm" variant={filtreOperateurMission === v ? "default" : "outline"} className="h-8 px-2 text-xs" aria-pressed={filtreOperateurMission === v} onClick={() => setFiltreOperateurMission(v)}>
                {v === "tous" ? "Tous opérateurs" : v}
              </Button>
            ))}
          </div>
          <div role="tablist" className="mt-2 grid grid-cols-3 gap-2">
            {ongletsMission.map((o) => {
              const on = ongletMission === o.v;
              const alerte = o.v === "bloques" && o.liste.length > 0;
              return (
                <button
                  key={o.v}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => { setOngletMission(o.v); setRechercheMission(""); }}
                  className={`min-h-12 break-words rounded-lg border px-1 py-1.5 text-xs font-bold transition ${
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : alerte
                        ? "border-amber-500/60 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
                        : "border-border bg-muted/30"
                  }`}
                >
                  {o.label} ({o.liste.filter(correspondOperateurMission).length})
                </button>
              );
            })}
          </div>
        </div>

        {triphasesAPreparer.length > 0 && <div className="mx-auto mb-4 max-w-3xl border-l-4 border-neon-yellow bg-card p-4" aria-label="Chantiers triphasés à préparer">
          <p className="flex items-center gap-2 font-bold"><TriangleAlert className="h-5 w-5 shrink-0 text-neon-yellow" />{triphasesAPreparer.length} chantier{triphasesAPreparer.length > 1 ? "s" : ""} triphasé{triphasesAPreparer.length > 1 ? "s" : ""} à préparer</p>
          <p className="mt-1 text-sm text-muted-foreground">Vérifiez le matériel triphasé avant le déplacement.</p>
          <ul className="mt-2 grid gap-2">{triphasesAPreparer.map((r) => <li key={r.id}><Button variant="outline" className="h-auto min-h-11 w-full justify-start whitespace-normal text-left" onClick={() => choisirMission(r.id)}><span className="min-w-0 break-words">{r.client_nom} · {new Date(r.date_debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}{r.technicien ? ` · ${r.technicien.split(" ")[0]}` : ""}</span></Button></li>)}</ul>
        </div>}

        {(
          <div className="mx-auto mt-3 max-w-3xl rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-semibold text-muted-foreground">
              {moi ? `Chantiers affectés à ${moi.nom.split(" ")[0]}` : "Tous les chantiers"}
              {` · ${ongletsMission.find((o) => o.v === ongletMission)?.label ?? ""}`}
            </p>
            {listeOnglet.length === 0 && <p className="mt-3 text-center text-sm text-muted-foreground">{"Rien dans cette rubrique."}</p>}
            {ongletMission === "jour" && !qMission && chantiersEnRetard.length > 0 && (
              <p className="mt-2 rounded-lg border border-red-500/60 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:bg-red-500/10 dark:text-red-300">
                {chantiersEnRetard.length} chantier{chantiersEnRetard.length > 1 ? "s" : ""} non réalisé{chantiersEnRetard.length > 1 ? "s" : ""} : la date est passée. Reprenez rendez-vous avec le client.
              </p>
            )}
            <ul className="mt-2 grid gap-2">
              {listeOnglet.map((r) => {
                const d = new Date(r.date_debut);
                const aujourdhui = new Date();
                const debutJour = new Date();
                debutJour.setHours(0, 0, 0, 0);
                const estAujourdhui =
                  d.getFullYear() === aujourdhui.getFullYear() &&
                  d.getMonth() === aujourdhui.getMonth() &&
                  d.getDate() === aujourdhui.getDate();
                const estEnRetard = estEnRetardNonRealise(r, debutJour);
                const estEnPause = r.statut === "en_pause";
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        choisirMission(r.id);
                      }}
                      className={`flex w-full min-w-0 items-center gap-3 rounded-lg border px-3 py-2 text-left transition hover:border-primary/50 ${estEnRetard ? "border-red-500/60 bg-red-50 dark:bg-red-500/10" : estEnPause ? "border-amber-500/60 bg-amber-50 dark:bg-amber-500/10" : "border-border bg-muted/30"}`}
                    >
                      <span className={`flex w-16 shrink-0 flex-col items-center rounded-lg px-1 py-1.5 text-center leading-tight ${estAujourdhui ? "bg-blue-600 text-slate-50" : "bg-slate-900 text-slate-50 dark:bg-slate-700"}`}>
                        <span className="text-[11px] font-bold uppercase">{estAujourdhui ? "Auj." : d.toLocaleDateString("fr-FR", { weekday: "short" })}</span>
                        <span className="text-2xl font-extrabold">{d.getDate()}</span>
                        <span className="text-[11px] font-semibold">{d.toLocaleDateString("fr-FR", { month: "short" })}</span>
                        <span className="text-sm font-extrabold">{creneauTexte(r.date_debut, r.creneau_fin, true)}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex min-w-0 items-center gap-1.5">{departement(r.cp_ville) && <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-sm font-extrabold text-slate-900">{departement(r.cp_ville)}</span>}<span className="truncate text-sm font-bold">{r.client_nom}</span></span>
                        <span className="block truncate text-xs font-semibold text-primary">{r.technicien ? `Affecté à ${r.technicien.split(" ")[0]}` : "Non affecté"}</span>
                        <ReseauClientBadge nom={r.reseau_client} />
                        <InterventionBadge rdv={r} /><TriphaseBadge phase={r.phase_installation} />
                        <span className="block truncate text-xs text-muted-foreground">{r.adresse}{r.cp_ville ? `, ${r.cp_ville}` : ""}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold text-muted-foreground">{styleStatut(r.statut).label}</span>
                    </button>
                    {estEnRetard && (
                      <p className="mt-1 rounded-lg border border-red-500/60 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:bg-red-500/10 dark:text-red-300">
                        Chantier non réalisé : la date est passée. Reprenez rendez-vous avec le client.
                      </p>
                    )}
                    {estEnPause && (
                      <p className="mt-1 rounded-lg border border-amber-500/60 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                        Partiellement réalisé — temps arrêté. Reprise uniquement avec « Reprendre les travaux ».
                      </p>
                    )}
                    {telLien(r.client_telephone) && (
                      <a href={telLien(r.client_telephone) ?? undefined} className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-base font-bold text-slate-50 hover:bg-emerald-700">
                        <Phone className="h-5 w-5" /> Appeler {r.client_telephone}
                      </a>
                    )}
                    {(estEnRetard || estEnPause || Boolean((r as { probleme?: boolean | null }).probleme)) && (
                      <div className="mt-1 grid grid-cols-2 gap-2">
                        <Button size="sm" variant="outline" className="h-10 border-red-400 text-red-600" onClick={() => setEchecRdv(r)}>
                          <TriangleAlert className="h-4 w-4" /> Rapport d'échec
                        </Button>
                        <Button size="sm" variant="outline" className="h-10" disabled={remettre.isPending} onClick={() => { if (window.confirm(`Remettre le chantier de ${r.client_nom} à planifier (date à fixer) ?`)) remettre.mutate(r.id); }}>
                          Remettre à planifier
                        </Button>
                        {TECHNICIENS.map((t) => (
                          <Button key={t.id} size="sm" variant={r.technicien === t.nom ? "default" : "secondary"} className="h-10" disabled={affecter.isPending} onClick={() => affecter.mutate({ id: r.id, technicien: t.nom })}>
                            Affecter à {t.nom.split(" ")[0]}
                          </Button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {moi && !qMission && ongletMission !== "termines" && chantiersAutresIntervenants.length > 0 && (
              <div className="mt-4 border-t border-border pt-3">
                {[
                  { titre: "À affecter — personne n’est encore prévu", liste: chantiersAutresIntervenants.filter((r) => !r.technicien) },
                  { titre: "Chantiers des autres intervenants", liste: chantiersAutresIntervenants.filter((r) => r.technicien) },
                ]
                  .filter((g) => g.liste.length > 0)
                  .map((g, gi) => (
                    <div key={g.titre} className={gi > 0 ? "mt-4" : ""}>
                      <p className="text-xs font-semibold text-muted-foreground">
                        {g.titre} ({g.liste.length})
                      </p>
                      <ul className="mt-2 grid gap-2">
                        {g.liste.map((r) => {
                          const d = new Date(r.date_debut);
                          return (
                            <li key={r.id}>
                              <button type="button" onClick={() => choisirMission(r.id)} className="flex w-full min-w-0 items-center gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2 text-left transition hover:border-primary/50">
                                <span className="w-24 shrink-0 text-xs font-bold capitalize">{d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}<br />{creneauTexte(r.date_debut, r.creneau_fin, true)}</span>
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-bold">{r.client_nom}</span>
                                  {r.technicien && <span className="block truncate text-xs font-semibold text-primary">Affecté à {technicienByNom(r.technicien)?.nom.split(" ")[0] ?? r.technicien}</span>}
                                  <InterventionBadge rdv={r} /><TriphaseBadge phase={r.phase_installation} />
                                </span>
                                <span className="shrink-0 text-xs font-semibold text-muted-foreground">{styleStatut(r.statut).label}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
        {planningComplet && chantiersNonAffectes.length > 0 && (
          <div className="mx-auto mt-3 max-w-3xl rounded-xl border-2 border-amber-400 bg-card p-4">
            <p className="text-sm font-bold text-amber-700 dark:text-amber-300">
              À affecter ({chantiersNonAffectes.length}) — personne n’est encore prévu sur ces chantiers
            </p>
            <ul className="mt-2 grid gap-2">
              {chantiersNonAffectes.map((r) => {
                const d = new Date(r.date_debut);
                return (
                  <li key={r.id} className="rounded-lg border border-border bg-muted/30 p-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {departement(r.cp_ville) && <span className="shrink-0 rounded bg-amber-400 px-1.5 py-0.5 text-sm font-extrabold text-slate-900">{departement(r.cp_ville)}</span>}
                      <span className="min-w-0 truncate text-sm font-bold">{r.client_nom}</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold capitalize">{d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} · {creneauTexte(r.date_debut, r.creneau_fin)}</p>
                    <ReseauClientBadge nom={r.reseau_client} />
                    <InterventionBadge rdv={r} /><TriphaseBadge phase={r.phase_installation} />
                    <p className="truncate text-xs text-muted-foreground">{r.adresse}{r.cp_ville ? `, ${r.cp_ville}` : ""}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {TECHNICIENS.map((t) => (
                        <Button key={t.id} size="sm" className="h-10" disabled={affecter.isPending} onClick={() => affecter.mutate({ id: r.id, technicien: t.nom })}>
                          Affecter à {t.nom.split(" ")[0]}
                        </Button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {echecRdv && <EchecChantierDialog rdv={echecRdv} onClose={() => setEchecRdv(null)} onSent={refresh} />}

      <div id="planning-complet" hidden={!planningComplet}>
        <Button variant="outline" className="mb-4 h-auto min-h-10 whitespace-normal" onClick={revenirMission}><Smartphone /> Revenir à Mission terrain</Button>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-mono text-primary">Planning</p>
          <h1 className="text-2xl font-extrabold tracking-tight mt-1">
            Chantiers, tournées & autorisations
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Adresse géolocalisée automatiquement, tournée optimisée, validation de chantier et
            autorisation de voirie.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setVueBilan((v) => !v)}
            className={`text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 border ${
              vueBilan ? "border-primary text-primary" : "border-border hover:border-primary"
            }`}
          >
            <Trophy className="h-4 w-4" /> Nos chantiers réalisés
          </button>
          <button
            type="button"
            onClick={() => {
              setModeSelection((m) => {
                const next = !m;
                if (next) {
                  setModeDistance(false);
                  setCibleDistanceId(null);
                }
                return next;
              });
              setSelection([]);
            }}
            className={`text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 border ${
              modeSelection ? "border-primary text-primary" : "border-border hover:border-primary"
            }`}
          >
            <ListChecks className="h-4 w-4" /> Programmer ensemble
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 border border-primary/60 text-primary hover:bg-primary/10"
          >
            <FileUp className="h-4 w-4" /> Importer (photo, PDF, Excel)
          </button>
          <button
            type="button"
            onClick={() => setFichesOpen(true)}
            className="text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 border border-primary/60 text-primary hover:bg-primary/10"
          >
            <FileUp className="h-4 w-4" /> Fiches techniques
          </button>
          {fichesOpen && (
            <FichesTechniquesDialog chantiers={(list.data ?? []).filter((r) => !r.archive)} onClose={() => setFichesOpen(false)} onDone={refresh} />
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2"
          >
            <Plus className="h-4 w-4" /> {open ? "Fermer" : "Nouveau rendez-vous"}
          </button>
        </div>
      </div>

      {enCours.length > 0 && (
        <div className={`mb-6 rounded-xl border border-violet-400/60 bg-violet-50 p-4 dark:bg-violet-500/10 ${modeIntervention ? "hidden md:block" : ""}`}>
          <p className="text-mono text-xs font-bold uppercase tracking-[0.14em] text-violet-700 dark:text-violet-300">
            Travaux en cours
          </p>
          <ul className="mt-2 grid gap-2">
            {enCours.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActive(r.id);
                    setDossier(r.id);
                  }}
                  className="w-full text-left rounded-lg bg-card/70 px-3 py-3 text-base font-semibold hover:text-primary"
                >
                  {r.client_nom}
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {r.cp_ville || r.adresse}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {vueBilan && (
        <div className="mb-8 bg-card border border-border rounded-xl p-5 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-mono text-xs text-primary uppercase tracking-[0.14em]">
                Nos chantiers réalisés
              </p>
              <h2 className="text-lg font-bold mt-1">Bilan du mois</h2>
            </div>
            <input
              type="month"
              value={moisBilan}
              onChange={(e) => setMoisBilan(e.target.value)}
              className="bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
            />
          </div>
          {bilan.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary mt-4" />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-4 mt-4">
                <Bilan label="Chantiers" valeur={String(bilan.data?.bilan.nb ?? 0)} />
                <Bilan label="Validés" valeur={String(bilan.data?.bilan.valides ?? 0)} />
                <Bilan
                  label="Montant HT"
                  valeur={montantsVisibles ? eurosFr(bilan.data?.bilan.montant_ht ?? 0) : "•••"}
                />
                <Bilan label="Kilomètres" valeur={`${Math.round(bilan.data?.bilan.km ?? 0)} km`} />
              </div>
              <ul className="divide-y divide-border mt-4">
                {(bilan.data?.chantiers ?? []).map((c) => (
                  <li
                    key={c.id}
                    className="py-3 flex flex-wrap items-baseline justify-between gap-3 text-sm"
                  >
                    <span className="font-semibold">
                      {c.client_nom}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {c.cp_ville || c.adresse}
                      </span>
                    </span>
                    <span className="text-mono text-xs text-muted-foreground">
                      {dateTimeFr(c.date_debut)}
                    </span>
                  </li>
                ))}
                {!bilan.data?.chantiers.length && (
                  <li className="py-3 text-sm text-muted-foreground">
                    Aucun chantier réalisé sur ce mois.
                  </li>
                )}
              </ul>
            </>
          )}
        </div>
      )}

      {modeSelection && (
        <div className="mb-8 bg-card border border-primary/50 rounded-xl p-5 shadow-sm">
          <p className="text-mono text-xs text-primary uppercase tracking-[0.14em]">
            Programmation groupée
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Cliquez les chantiers sur la carte dans l'ordre souhaité (Chantier 1, Chantier 2…).
            Vous pouvez changer le chantier de départ à tout moment : l'itinéraire routier réel
            (jamais à vol d'oiseau) s'affiche directement sur la carte avec le temps sur chaque ligne.
          </p>

          {selRows.length > 0 && (
            <ul className="mt-4 grid gap-2">
              {selRows.map((r, i) => {
                const ville = r.cp_ville || r.adresse || r.client_nom;
                const prev = i > 0 ? selRows[i - 1] : null;
                const prevVille = prev ? prev.cp_ville || prev.adresse || prev.client_nom : null;
                const arrivee = i === 0 ? itineraireGroupe.data?.arrivee : null;
                const troncon = i > 0 ? itineraireGroupe.data?.troncons[i - 1] : null;
                return (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background/50 px-3 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold">
                        <span className="text-mono text-xs mr-2 inline-grid h-6 w-6 place-items-center rounded-full bg-blue-600 text-white">
                          {i + 1}
                        </span>
                        <span>{ville}</span>
                        <span className="font-normal text-muted-foreground"> · {r.client_nom}</span>
                      </div>
                      {i === 0 ? (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 pl-8">
                          {itineraireGroupe.isFetching
                            ? "Calcul de l'arrivée…"
                            : arrivee && !arrivee.indisponible
                              ? `Arrivée : Départ ${depart.label} → ${ville} · ${dureeFr(arrivee.minutes)} · ${arrivee.km} km`
                              : arrivee?.indisponible
                                ? "Itinéraire routier d'arrivée indisponible"
                                : null}
                        </p>
                      ) : (
                        <p className="text-xs text-blue-700 dark:text-blue-300 pl-8">
                          {itineraireGroupe.isFetching
                            ? "Calcul entre chantiers…"
                            : troncon && !troncon.indisponible
                              ? `${prevVille} → ${ville} · ${dureeFr(troncon.minutes)} · ${troncon.km} km`
                              : troncon?.indisponible
                                ? "Itinéraire routier entre ces deux chantiers indisponible"
                                : null}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelection((prevIds) => mettreEnPremier(prevIds, r.id))}
                          className="text-mono text-[11px] rounded border border-primary/50 px-2 py-1 text-primary hover:bg-primary/10"
                        >
                          Commencer ici
                        </button>
                      )}
                      {i > 0 && (
                        <button
                          type="button"
                          aria-label="Monter"
                          onClick={() => setSelection((prevIds) => deplacerChantier(prevIds, r.id, -1))}
                          className="text-mono text-[11px] rounded border border-border px-2 py-1 hover:border-primary"
                        >
                          ↑
                        </button>
                      )}
                      {i < selRows.length - 1 && (
                        <button
                          type="button"
                          aria-label="Descendre"
                          onClick={() => setSelection((prevIds) => deplacerChantier(prevIds, r.id, 1))}
                          className="text-mono text-[11px] rounded border border-border px-2 py-1 hover:border-primary"
                        >
                          ↓
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => basculerSelection(r.id)}
                        className="text-mono text-[11px] text-muted-foreground hover:text-destructive px-1.5 py-1"
                      >
                        Retirer
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {selRows.length >= 2 && (
            <div className="mt-4 rounded-lg border border-blue-500/50 bg-blue-500/5 p-4">
              {itineraireGroupe.isFetching || !itineraireGroupe.data ? (
                <p className="text-sm inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" /> Calcul de l'itinéraire routier réel…
                </p>
              ) : itineraireGroupe.data.indisponible ? (
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                  Le service d'itinéraire routier n'a pas répondu pour un tronçon — aucun calcul à vol d'oiseau n'est affiché.
                </p>
              ) : (
                <>
                  <p className="text-sm font-bold">
                    Parcours complet : Départ ({depart.label}) →{" "}
                    {selRows.map((r) => r.cp_ville || r.client_nom).join(" → ")} → Retour
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 mt-3 text-sm">
                    <p>
                      Ensemble le même jour :{" "}
                      <strong>
                        {itineraireGroupe.data.kmEnsemble} km ·{" "}
                        {dureeFr(itineraireGroupe.data.minutesEnsemble)}
                      </strong>{" "}
                      de route
                    </p>
                    <p>
                      En déplacements séparés :{" "}
                      <strong>
                        {itineraireGroupe.data.kmSepares} km ·{" "}
                        {dureeFr(itineraireGroupe.data.minutesSepares)}
                      </strong>
                    </p>
                  </div>
                  {kmEconomises > 0 && (
                    <p className="mt-3 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      Économie en groupant : {kmEconomises} km, environ {economieDeux.litres} L de
                      carburant ({economieDeux.euros} €) et{" "}
                      {dureeFr(
                        Math.max(
                          itineraireGroupe.data.minutesSepares - itineraireGroupe.data.minutesEnsemble,
                          0,
                        ),
                      )}{" "}
                      de route en moins.
                    </p>
                  )}
                  <p className="mt-2 text-sm font-semibold">
                    {itineraireGroupe.data.nuiteeConseillee
                      ? "Trop de route pour une seule journée : nuitée sur place conseillée."
                      : "Faisable dans la même journée."}
                  </p>
                </>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-end gap-3 mt-4">
            <label className="block">
              <span className="text-mono text-xs text-muted-foreground">
                Date du premier chantier
              </span>
              <DateAvecJour
                type="datetime-local"
                value={dateGroupee}
                onChange={(e) => setDateGroupee(e.target.value)}
                className="mt-2 bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
              />
            </label>
            <button
              type="button"
              disabled={selection.length < 2 || !dateGroupee || programmerGroupe.isPending}
              onClick={() => {
                const d = new Date(dateGroupee);
                if (Number.isNaN(d.getTime())) {
                  setError("Merci d'indiquer une date valide.");
                  return;
                }
                programmerGroupe.mutate({
                  ids: selection,
                  date_debut: d.toISOString(),
                  nuitee: false,
                  technicien: moi?.nom ?? null,
                });
              }}
              className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm disabled:opacity-40"
            >
              Enregistrer la tournée ({selection.length})
            </button>
            <button
              type="button"
              disabled={selection.length < 2 || !dateGroupee || programmerGroupe.isPending}
              onClick={() => {
                const d = new Date(dateGroupee);
                if (Number.isNaN(d.getTime())) {
                  setError("Merci d'indiquer une date valide.");
                  return;
                }
                programmerGroupe.mutate({
                  ids: selection,
                  date_debut: d.toISOString(),
                  nuitee: true,
                  technicien: moi?.nom ?? null,
                });
              }}
              className="text-mono text-xs px-4 py-2.5 rounded-sm border border-border hover:border-primary disabled:opacity-40"
            >
              Étaler sur plusieurs jours (nuitée)
            </button>
            <Link
              to="/attachements"
              search={{ rdv: selection.join(",") }}
              disabled={selection.length < 1}
              className={`text-mono text-xs px-4 py-2.5 rounded-sm border border-primary text-primary hover:bg-primary/10 ${selection.length < 1 ? "pointer-events-none opacity-40" : ""}`}
            >
              Faire un attachement ({selection.length})
            </Link>
          </div>
        </div>
      )}

      {aRanger.length > 0 && !vueArchives && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <p className="text-sm">
            <strong>{aRanger.length}</strong> chantier{aRanger.length > 1 ? "s" : ""} terminé
            {aRanger.length > 1 ? "s" : ""} peu{aRanger.length > 1 ? "vent" : "t"} être clôturé
            {aRanger.length > 1 ? "s" : ""} dans « Chantiers clôturés ».
          </p>
          <button
            type="button"
            onClick={() => {
              if (!window.confirm(`Clôturer ${aRanger.length} chantier(s) terminé(s) ?`)) return;
              for (const r of aRanger) archiver.mutate({ id: r.id, archive: true });
            }}
            className="text-mono text-xs px-4 py-2.5 rounded-sm border border-border hover:border-primary inline-flex items-center gap-2"
          >
            <Archive className="h-4 w-4" /> Tout clôturer
          </button>
        </div>
      )}



      {open && (
        <form
          onSubmit={onSubmit}
          className="bg-card border border-border rounded-xl p-5 shadow-sm mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Field label="Client" name="client_nom" required />
          <Field label="Client (BUMP, 50FIVE, AMARA, DKV…)" name="reseau_client" />
          <Field label="Téléphone" name="client_telephone" />
          <Field label="Email" name="client_email" type="email" />
          <AdresseFields required />
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Type</span>
            <select
              name="type"
              defaultValue="installation"
              className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
            >
              {TYPES.map((t) => (
                <option key={t.v} value={t.v}>
                  {t.l}
                </option>
              ))}
            </select>
          </label>
          <NatureInterventionField value="installation" />
          <Field
            key={prefillDate}
            label="Date & heure"
            name="date_debut"
            type="datetime-local"
            required
            defaultValue={prefillDate ? `${prefillDate}T09:00` : undefined}
          />
          <Field label="Créneau : arrivée au plus tard (facultatif, ex. 16:00)" name="creneau_fin" type="time" />
          <Field label="Durée sur site (min)" name="duree_min" type="number" defaultValue="120" />
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Technicien</span>
            <select
              name="technicien"
              defaultValue={depart.nom}
              className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
            >
              <option value="">À attribuer</option>
              {TECHNICIENS.map((t) => (
                <option key={t.id} value={t.nom}>
                  {t.nom} — départ {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Origine du chantier</span>
            <select
              name="origine"
              defaultValue="direct"
              className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
            >
              <option value="direct">Client direct</option>
              <option value="sous_traitance">Sous-traitance / partenaire</option>
            </select>
          </label>
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Partenaire / donneur d&apos;ordre</span>
            <DonneurOrdreField name="partenaire" />
          </label>
          <Field label="Montant convenu HT (€)" name="montant_ht" type="number" defaultValue="0" />
          <Field label="TVA (%)" name="tva_pct" type="number" defaultValue="20" />
          <Field label="Objet" name="titre" placeholder="Pose borne 7,4 kW (monophasé 32A)" />
          <Field
            label="Désignation du chantier"
            name="designation"
            placeholder="Ex. Inter de Rennes — prestation pour PureEnergie"
          />
          <Field label="Métrage estimé (m)" name="metrage_m" type="number" defaultValue="0" />
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Puissance de la borne</span>
            <select name="puissance_borne" defaultValue="À définir" className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
              <option value="3,7 kW">3,7 kW — prise renforcée</option><option value="7,4 kW">7,4 kW — standard maison (32A mono)</option><option value="11 kW">11 kW — recharge accélérée</option><option value="22 kW">22 kW — forte puissance (triphasé)</option><option>À définir</option>
            </select>
          </label>
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Alimentation</span>
            <select name="phase_installation" defaultValue="À définir" className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
              <option>Monophasé</option><option>Triphasé</option><option>À définir</option>
            </select>
          </label>
          <label className="block">
            <span className="text-mono text-xs text-muted-foreground">Implantation de la borne</span>
            <select name="type_pose" defaultValue="À définir" className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
              <option>Intérieure</option><option>Extérieure</option><option>Sur pied</option><option>À définir</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="text-mono text-xs text-muted-foreground">
              Étiquettes (séparées par des virgules)
            </span>
            <input
              name="etiquettes"
              list="etiquettes-suggestions"
              placeholder="Borne 7,4 kW (mono 32A), Copropriété, Urgent"
              className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
            />
            <datalist id="etiquettes-suggestions">
              {ETIQUETTES_SUGGEREES.map((e) => (
                <option key={e} value={e} />
              ))}
            </datalist>
          </label>

          <label className="block sm:col-span-2 lg:col-span-2">
            <span className="text-mono text-xs text-muted-foreground">Notes</span>
            <textarea
              name="notes"
              rows={2}
              className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-4">
            <button
              type="submit"
              disabled={create.isPending}
              className="hero-grad text-primary-foreground text-mono text-xs px-5 py-3 rounded-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />} Planifier
            </button>
            {error && <p className="text-mono text-xs text-destructive">{error}</p>}
          </div>
        </form>
      )}

      <div className="mx-auto grid w-full min-w-0 max-w-full items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* Colonne gauche : carte puis liste des rendez-vous, sans espace vide */}
        <div className="w-full min-w-0 max-w-full space-y-6">
        <MobileSectionTrigger
          label="Carte des interventions"
          count={points.length}
          open={!modeIntervention || mobileSections.carte}
          onToggle={() => toggleMobileSection("carte")}
        />
        {/* CARTE — en haut à gauche */}
        <section className={`w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card shadow-sm ${modeIntervention && !mobileSections.carte ? "hidden md:block" : ""}`}>
          <div className="grid min-w-0 gap-2 border-b border-border px-4 py-4 sm:flex sm:flex-wrap sm:items-center sm:gap-x-5 sm:px-5">
            <h2 className="text-mono text-xs font-bold uppercase tracking-[0.14em] flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" /> Carte des interventions
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={geoActive ? "default" : "outline"}
                className="h-8 gap-1.5 text-xs font-bold"
                onClick={() => setGeoActive((v) => !v)}
              >
                <LocateFixed className="h-3.5 w-3.5" /> {geoActive ? "Position en direct active" : "Ma position en direct"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1.5 text-xs font-bold"
                onClick={() => setCartePleinEcran(true)}
              >
                <Maximize2 className="h-3.5 w-3.5" /> Agrandir la carte
              </Button>
            </div>
            <div className="grid w-full min-w-0 grid-cols-2 gap-x-3 gap-y-2 text-[11px] font-semibold text-muted-foreground sm:ml-auto sm:flex sm:w-auto sm:flex-wrap sm:gap-4">
              <Legende color={STATUT_COLORS.planifie!} label="Programmé" />
              <Legende color={STATUT_COLORS.confirme!} label="Confirmé" />
              <Legende color={STATUT_COLORS.realise!} label="Réalisé / validé" />
              <Legende color={STATUT_COLORS.annule!} label="Annulé" />
              <Legende color={STATUT_COLORS.en_pause!} label="En pause" />
              <Legende color={COULEUR_PROBLEME} label="Problématique" />
            </div>
          </div>
          <div className="w-full min-w-0 max-w-full p-2.5 sm:p-4">
            {modeSelection && (
              <p className="mb-3 rounded-lg border border-blue-500/50 bg-blue-500/10 px-3 py-2 text-sm font-semibold text-blue-700 dark:text-blue-300">
                Cliquez directement les repères sur la carte pour cocher les chantiers à faire
                ensemble ({selection.length} coché{selection.length > 1 ? "s" : ""}).
              </p>
            )}
            <InterventionsMap
              markers={points}
              activeId={active}
              onSelect={choisirDepuisCarte}
              height={isMobile ? 300 : 620}
              scrollWheelZoom
              selectionMode={modeSelection}
              selectedIds={selection}
              onToggleSelect={basculerSelection}
              onAssign={(id, tech) => affecter.mutate({ id, technicien: tech })}
              techniciens={techsTerrain}
              onAssignTechnicien={(id, technicien_id, nom) => affecterDepuisCarte.mutate({ id, technicien_id, nom })}
              positionLive={positionLive}
              routeCoords={
                modeSelection
                  ? (itineraireGroupe.data?.arrivee.coords ?? null)
                  : (trajetChoisi?.coords ?? null)
              }
              routeEstime={
                modeSelection
                  ? (itineraireGroupe.data?.arrivee.indisponible ?? false)
                  : (itineraire.data?.estime ?? false)
              }
              routeLabel={
                modeSelection
                  ? itineraireGroupe.data && !itineraireGroupe.data.arrivee.indisponible
                    ? libelleTroncon("Départ → 1", itineraireGroupe.data.arrivee.minutes, itineraireGroupe.data.arrivee.km)
                    : null
                  : trajetChoisi && !itineraire.data?.estime
                    ? libelleTroncon("Départ", trajetChoisi.minutes, trajetChoisi.km)
                    : null
              }
              troncons={
                modeSelection
                  ? (itineraireGroupe.data?.troncons ?? []).map((t, i) => ({
                      coords: t.coords,
                      label: t.indisponible ? null : libelleTroncon(`${i + 1} → ${i + 2}`, t.minutes, t.km),
                    }))
                  : modeDistance && trajetEntre.data && !trajetEntre.data.indisponible
                    ? [
                        {
                          coords: trajetEntre.data.coords,
                          label: libelleTroncon("Entre chantiers", trajetEntre.data.minutes, trajetEntre.data.km),
                        },
                      ]
                    : []
              }
              tourneeCoords={modeSelection ? null : (tourneeReel.data?.coords ?? null)}
              visible={planningComplet}
            />

            <div className="mt-3 min-w-0 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-[11px] font-semibold text-muted-foreground">
              {!modeSelection && activeRow && (
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2">
                  <button
                    type="button"
                    onClick={() => {
                      setModeDistance((v) => !v);
                      setCibleDistanceId(null);
                    }}
                    className={`rounded-md border px-3 py-1.5 text-xs font-bold transition ${
                      modeDistance
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-blue-500/60 text-blue-700 dark:text-blue-300 hover:bg-blue-500/10"
                    }`}
                  >
                    {modeDistance ? "Quitter la mesure entre chantiers" : "Temps vers un autre chantier"}
                  </button>
                  {modeDistance && (
                    <span className="text-xs text-blue-700 dark:text-blue-300">
                      {cibleDistanceRow
                        ? trajetEntre.isFetching
                          ? "Calcul du temps de route réel…"
                          : trajetEntre.data?.indisponible
                            ? "Itinéraire routier indisponible (pas de vol d'oiseau)"
                            : trajetEntre.data
                              ? `${activeRow.cp_ville || activeRow.client_nom} → ${cibleDistanceRow.cp_ville || cibleDistanceRow.client_nom} : ${dureeFr(trajetEntre.data.minutes)} · ${trajetEntre.data.km} km`
                              : null
                        : `Départ : ${activeRow.cp_ville || activeRow.client_nom} — cliquez un autre chantier sur la carte`}
                    </span>
                  )}
                </div>
              )}
              {itineraire.isFetching ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" /> Calcul de l'itinéraire routier…
                </span>
              ) : itineraire.data ? (
                <div className="min-w-0 space-y-2">
                  {itineraire.data.estime ? (
                    <p className="text-primary">Itinéraire routier indisponible — ouvrez Waze</p>
                  ) : (
                    <>
                      <p className="text-mono text-primary">Départ {departTrajet.nom.split(" ")[0]} ({departTrajet.label})</p>
                      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
                        <button type="button" onClick={() => setAvecPeage(true)} className={`w-full rounded-md border px-3 py-2 text-left text-xs font-bold sm:w-auto ${avecPeage ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                          Avec péage · {itineraire.data.km} km · {dureeFr(itineraire.data.minutes)}
                          {itineraire.data.prixPeage > 0 ? ` · ≈ ${itineraire.data.prixPeage.toFixed(2).replace(".", ",")} €` : " · sans péage sur ce trajet"}
                        </button>
                        {itineraire.data.sansPeage && (
                          <button type="button" onClick={() => setAvecPeage(false)} className={`w-full rounded-md border px-3 py-2 text-left text-xs font-bold sm:w-auto ${!avecPeage ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                            Sans péage · {itineraire.data.sansPeage.km} km · {dureeFr(itineraire.data.sansPeage.minutes)} · 0 €
                          </button>
                        )}
                      </div>
                    </>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {activeRow && (
                      <a className="inline-flex items-center gap-1 text-primary underline" href={wazeLien(activeRow.adresse, activeRow.cp_ville, activeRow.lat, activeRow.lng)} target="_blank" rel="noreferrer">
                        <Navigation className="h-3 w-3" /> Ouvrir dans Waze
                      </a>
                    )}
                    {tourneeReel.data && tourneeReel.data.etapes.length > 1 && (
                      <span>
                        Boucle complète : {tourneeReel.data.kmTotal} km · {dureeFr(tourneeReel.data.minutes)}
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <span>Cliquez une intervention pour afficher l'itinéraire routier réel.</span>
              )}
            </div>
          </div>
        </section>

        <MobileSectionTrigger
          label="Tous les rendez-vous"
          count={rows.length}
          open={!modeIntervention || mobileSections.rendezvous}
          onToggle={() => toggleMobileSection("rendezvous")}
        />
        <section className={`space-y-6 ${modeIntervention && !mobileSections.rendezvous ? "hidden md:block" : ""}`}>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-mono text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              {vueListe === "recherche" ? "Point client — tous les chantiers" : vueListe === "clotures" ? "Chantiers clôturés" : vueListe === "annules" ? "Rendez-vous annulés" : "Rendez-vous programmés"}
            </h2>
            <div className="ml-auto inline-flex rounded-full border border-border p-0.5">
              <button
                type="button"
                onClick={() => { setVueListe("encours"); setFiltreStatut("tous"); }}
                className={`text-[11px] px-3 py-1.5 rounded-full transition ${
                  vueListe === "encours" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"
                }`}
              >
                À faire ({nbEnCours})
              </button>
              <button
                type="button"
                onClick={() => { setVueListe("annules"); setFiltreStatut("tous"); }}
                className={`text-[11px] px-3 py-1.5 rounded-full transition ${
                  vueListe === "annules" ? "bg-destructive text-destructive-foreground" : "text-muted-foreground hover:text-destructive"
                }`}
              >
                Annulés ({nbAnnules})
              </button>
              <button
                type="button"
                onClick={() => { setVueListe("clotures"); setFiltreStatut("tous"); }}
                className={`text-[11px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 transition ${
                  vueListe === "clotures" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"
                }`}
              >
                <Archive className="h-3.5 w-3.5" /> Chantiers clôturés ({nbArchives})
              </button>
              <button
                type="button"
                onClick={() => { setVueListe("recherche"); setFiltreStatut("tous"); setFiltreProbleme(false); }}
                className={`text-[11px] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 transition ${
                  vueListe === "recherche" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-primary"
                }`}
              >
                <Search className="h-3.5 w-3.5" /> Point client
              </button>
            </div>
          </div>

          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <div className="flex min-w-max items-center gap-2">
            {[
              { v: "tous", l: vueListe === "encours" ? "Tous sauf partiels" : "Tous", point: "bg-muted-foreground" },
              ...STATUTS.filter((s) => (vueListe === "annules" ? false : s.v !== "annule")).map((s) => ({ v: s.v, l: s.l, point: styleStatut(s.v).point })),
            ].map((f) => {
              const nb =
                f.v === "tous"
                  ? toutes.filter((r) => ongletDe(r) === vueListe && (vueListe !== "encours" || r.statut !== "en_pause")).length
                  : toutes.filter(
                      (r) => ongletDe(r) === vueListe && r.statut === f.v,
                    )
                      .length;
              const on = filtreStatut === f.v;
              // Un état vide ne s'affiche pas : moins de chiffres à lire.
              if (f.v !== "tous" && nb === 0 && !on) return null;
              return (
                <button
                  key={f.v}
                  type="button"
                  onClick={() => setFiltreStatut(f.v)}
                  className={`shrink-0 text-mono text-[11px] px-3 py-1.5 rounded-full border inline-flex items-center gap-1.5 transition ${
                    on
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/60"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${f.point}`} /> {f.l} ({nb})
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setFiltreProbleme((v) => !v)}
              className={`shrink-0 text-mono text-[11px] px-3 py-1.5 rounded-full border inline-flex items-center gap-1.5 transition ${
                filtreProbleme
                  ? "border-red-600 bg-red-600/15 text-red-700 dark:text-red-300"
                  : "border-border text-muted-foreground hover:border-red-600/60 hover:text-red-700 dark:hover:text-red-300"
              }`}
            >
              <TriangleAlert className="h-3.5 w-3.5" /> Problématiques ({toutes.filter((r) => ongletDe(r) === vueListe && Boolean((r as { probleme?: boolean | null }).probleme)).length})
            </button>
            <button
              type="button"
              onClick={() => setMontantsVisibles((v) => !v)}
              className="shrink-0 text-mono text-[11px] px-3 py-1.5 rounded-full border border-border text-muted-foreground hover:border-primary hover:text-primary inline-flex items-center gap-1.5"
            >
              {montantsVisibles ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Masquer les montants
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Afficher les montants
                </>
              )}
            </button>
          </div>
          </div>
          {vueListe === "encours" && (() => {
            const parts = STATUTS.filter((s) => s.v !== "annule")
              .map((s) => ({ l: s.l.toLowerCase(), n: toutes.filter((r) => ongletDe(r) === "encours" && r.statut === s.v).length }))
              .filter((x) => x.n > 0);
            return (
              <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                <strong className="text-foreground">{nbEnCours} chantiers à faire</strong> = {parts.map((x) => `${x.n} ${x.l}`).join(" + ")}.
                {" "}Les terminés validés vont dans « Chantiers clôturés », les annulés dans « Annulés ».
              </p>
            );
          })()}

          {(vueArchives || vueListe === "recherche") && (
            <div className="space-y-2">
              <input
                type="search"
                value={rechercheArchives}
                onChange={(e) => setRechercheArchives(e.target.value)}
                placeholder={vueListe === "recherche" ? "Point client : nom du client, ville, donneur d'ordre (ENSIO, BUMP…), type d'intervention…" : "Rechercher : nom du client, département (ex. 44), BUMP, CAP BORNES, 50FIVE…"}
                className="w-full rounded-lg border border-border bg-background px-3 py-3 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {[...new Set(toutes.filter((r) => vueListe === "recherche" || ongletDe(r) === "clotures").map((r) => r.reseau_client?.trim()).filter(Boolean) as string[])]
                  .sort((a, b) => a.localeCompare(b, "fr"))
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRechercheArchives((q) => (q.toLowerCase() === n.toLowerCase() ? "" : n))}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${rechercheArchives.toLowerCase() === n.toLowerCase() ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                    >
                      {n}
                    </button>
                  ))}
                {rechercheArchives && (
                  <button type="button" onClick={() => setRechercheArchives("")} className="rounded-full border border-border px-3 py-1.5 text-xs">
                    Effacer ({rows.length} trouvé{rows.length > 1 ? "s" : ""})
                  </button>
                )}
              </div>
            </div>
          )}
          {list.isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : !groups.length ? (
            <p className="text-sm text-muted-foreground">
              {vueListe === "annules"
                ? "Aucun rendez-vous annulé."
                : vueListe === "recherche"
                ? "Aucun chantier ne correspond à cette recherche."
                : vueArchives
                ? "Aucun chantier archivé pour le moment."
                : filtreStatut !== "tous"
                  ? "Aucun chantier dans cet état."
                  : "Aucun rendez-vous. Créez le premier avec « Nouveau rendez-vous »."}
            </p>
          ) : (

            groups.map(([day, items]) => (
              <div key={day}>
                <h2 className="text-mono text-xs text-primary uppercase mb-3">{day}</h2>
                <ul className="grid gap-3 xl:grid-cols-2">

                  {items.map((r) => {
                    const v = voirieByRdv.get(r.id);
                    const isChantierPanel = panel?.id === r.id && panel.tab === "chantier";
                    const isVoiriePanel = panel?.id === r.id && panel.tab === "voirie";
                    const isMontantPanel = panel?.id === r.id && panel.tab === "montant";
                    const isAdressePanel = panel?.id === r.id && panel.tab === "adresse";
                    const isDatePanel = panel?.id === r.id && panel.tab === "date";
                    const isDossierPanel = panel?.id === r.id && panel.tab === "dossier";
                     const dossierOuvert = dossier === r.id;
                     // Dossiers repliés par défaut : nom, type, client, affectation, date et adresse seulement.
                     const toutOuvert = ouverts[r.id] ?? false;
                    const st = styleStatut(r.statut);
                    const notesVisibles =
                      r.notes && !estNoteAutoDepuisDevis(r.notes) ? r.notes : null;
                    const tel = telLien(r.client_telephone);
                    const wa = whatsappLien(
                      r.client_telephone,
                      `Bonjour ${r.client_nom}, Borne de l'Ouest au sujet de votre installation de borne de recharge.`,
                    );
                    return (
                      <li
                        key={r.id}
                        id={`planning-dossier-${r.id}`}
                        className={`relative overflow-hidden border rounded-xl p-4 pl-5 h-fit transition-all duration-200 hover:shadow-md before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1.5 ${st.barre} ${st.fond} ${
                          active === r.id
                            ? "border-primary shadow-md ring-1 ring-primary/30"
                            : "border-border"
                        } ${r.statut === "annule" ? "opacity-75" : ""}`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium flex flex-wrap items-center gap-2">
                              <span className="min-w-0 break-words">
                                <Button variant="link" className="h-auto whitespace-normal p-0 text-left text-base" onClick={() => { choisirMission(r.id); revenirMission(); }}>{r.client_nom}</Button>
                                <span className="text-muted-foreground font-normal">
                                  {" "}
                                  — {r.titre}
                                </span>
                              </span>
                              <span
                                className={`text-mono text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border ${st.badge}`}
                              >
                                {st.label}
                              </span>
                              <InterventionBadge rdv={r} /><TriphaseBadge phase={r.phase_installation} />
                              {Boolean((r as { probleme?: boolean | null }).probleme) && (
                                <span className="text-mono text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full border border-red-600/60 bg-red-600/15 text-red-700 dark:text-red-300">
                                  Problématique
                                </span>
                              )}
                              {!r.date_a_confirmer && (
                                <span className="text-mono text-[10px] font-bold px-2 py-0.5 rounded-full border border-primary/40 text-primary">
                                  {new Date(r.date_debut).toLocaleDateString("fr-FR", {
                                    day: "2-digit",
                                    month: "short",
                                  })}
                                </span>
                              )}
                              {r.archive && (
                                <span className="text-mono text-[10px] px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                                  Archivé
                                </span>
                              )}
                            </p>
                            {Boolean((r as { probleme?: boolean | null }).probleme) && (r as { probleme_note?: string | null }).probleme_note && (
                              <p className="mt-1 rounded-md border border-red-300 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{(r as { probleme_note?: string | null }).probleme_note}</p>
                            )}
                            {r.designation && (
                              <p className="text-sm text-primary mt-0.5">{r.designation}</p>
                            )}
                            <ReseauClientBadge nom={r.reseau_client} />
                            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                              <Users className="h-3.5 w-3.5 text-muted-foreground" />
                              {r.technicien ? `Affecté à ${r.technicien}` : "Non affecté"}
                              {r.receptionne_at && <span className="ml-2 text-emerald-600">· Réceptionné</span>}
                            </p>
                            {/* Réception validée par l'équipe (point client ENSIO en direct). */}
                            {(r.statut === "termine" || r.statut === "realise" || r.receptionne_at) && (<div><button
                              type="button"
                              disabled={majOptions.isPending}
                              onClick={() => majOptions.mutate({ id: r.id, receptionne: !r.receptionne_at }, { onSuccess: () => toast.success(r.receptionne_at ? "Réception retirée" : "Chantier marqué réceptionné") })}
                              className={`mt-2 text-mono text-[11px] font-bold min-h-[34px] px-3 rounded-full border inline-flex items-center gap-1.5 transition disabled:opacity-60 ${
                                r.receptionne_at
                                  ? "border-emerald-500 bg-emerald-500/15 text-emerald-600"
                                  : "border-border text-muted-foreground hover:border-emerald-500 hover:text-emerald-600"
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {r.receptionne_at ? `Réceptionné le ${new Date(r.receptionne_at).toLocaleDateString("fr-FR")}` : "Marquer comme réceptionné"}
                            </button></div>)}

                            {toutOuvert && (<>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const actif = Boolean((r as { probleme?: boolean | null }).probleme);
                                if (actif) {
                                  if (window.confirm(`Retirer le signalement « problématique » du chantier de ${r.client_nom} ?`)) majOptions.mutate({ id: r.id, probleme: false });
                                } else {
                                  const note = window.prompt(`Signaler le chantier de ${r.client_nom} comme problématique / non conforme.\n\nDécrivez le problème (facultatif) :`);
                                  if (note !== null) majOptions.mutate({ id: r.id, probleme: true, probleme_note: note || null });
                                }
                              }}
                              className={`mt-2 text-mono text-[11px] px-2.5 py-1.5 rounded-full border inline-flex items-center gap-1.5 transition ${
                                Boolean((r as { probleme?: boolean | null }).probleme)
                                  ? "border-red-600 bg-red-600/15 text-red-700 dark:text-red-300"
                                  : "border-red-300 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                              }`}
                            >
                              <TriangleAlert className="h-3.5 w-3.5" /> {Boolean((r as { probleme?: boolean | null }).probleme) ? "Problème signalé — retirer" : "Signaler un problème"}
                            </button>

                            {/* Affectation possible directement depuis la liste du planning complet. */}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="text-mono text-[10px] font-bold uppercase tracking-wide text-muted-foreground inline-flex items-center gap-1">
                                <Users className="h-3.5 w-3.5" /> Affectation
                              </span>
                              {TECHNICIENS.map((t) => (
                                <button
                                  key={t.id}
                                  type="button"
                                  disabled={affecter.isPending || r.technicien === t.nom}
                                  onClick={() => affecter.mutate({ id: r.id, technicien: t.nom })}
                                  className={`text-mono text-[11px] px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 transition disabled:opacity-60 ${
                                    r.technicien === t.nom
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border text-muted-foreground hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  {t.nom.split(" ")[0]}
                                </button>
                              ))}
                              {r.technicien && (
                                <button
                                  type="button"
                                  disabled={affecter.isPending}
                                  onClick={() => {
                                    if (window.confirm(`Retirer l'affectation du chantier de ${r.client_nom} ?`))
                                      affecter.mutate({ id: r.id, technicien: null });
                                  }}
                                  className="text-mono text-[11px] px-2.5 py-1 rounded-full border border-border text-muted-foreground transition hover:border-red-400 hover:text-red-600 disabled:opacity-60"
                                >
                                  Retirer
                                </button>
                              )}
                            </div>
                            </>)}

                            {toutOuvert && (tel || wa || r.client_email) && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                {tel && (
                                  <a
                                    href={tel}
                                    className="text-mono text-[11px] px-2.5 py-1.5 rounded-full border border-border text-foreground inline-flex items-center gap-1.5 transition hover:border-primary hover:text-primary"
                                  >
                                    <Phone className="h-3.5 w-3.5" /> Appeler
                                  </a>
                                )}
                                {wa && (
                                  <a
                                    href={wa}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-mono text-[11px] px-2.5 py-1.5 rounded-full border border-emerald-500/50 text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1.5 transition hover:bg-emerald-500/10"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                                  </a>
                                )}
                                {r.client_telephone && (
                          <span className="text-mono text-[11px] text-muted-foreground break-all">
                                    {r.client_telephone}
                                  </span>
                                )}
                              </div>
                            )}


                            <p className="text-xs text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-3 w-3" />{" "}
                                {r.date_a_confirmer
                                  ? "Rendez-vous à prendre"
                                  : `${dateTimeFr(r.date_debut)}${r.creneau_fin ? ` (${creneauTexte(r.date_debut, r.creneau_fin)})` : ""} · ${dureeFr(r.duree_min)}`}
                               </span>
                              {r.date_a_confirmer && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDossier(r.id);
                                    setPanel({ id: r.id, tab: "date" });
                                  }}
                                  className="text-mono text-[11px] rounded-full border border-amber-500/60 text-amber-600 dark:text-amber-400 px-2.5 py-1 inline-flex items-center gap-1 transition hover:bg-amber-500/10"
                                >
                                  <CalendarClock className="h-3 w-3" /> Fixer la date
                                </button>
                              )}

                              <a
                                href={wazeLien(r.adresse, r.cp_ville, r.lat, r.lng)}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                                title="Ouvrir dans Waze"
                              >
                                <MapPin className="h-3 w-3" /> {r.adresse}
                                {r.cp_ville ? `, ${r.cp_ville}` : ""}
                              </a>
                              {r.distance_km != null ? (
                                <span className="inline-flex items-center gap-1 text-mono">
                                  <RouteIcon className="h-3 w-3" />{" "}
                                  {Math.round(Number(r.distance_km))} km ·{" "}
                                  {dureeFr(Number(r.duree_trajet_min ?? 0))}
                                </span>
                              ) : (
                                <span className={`text-mono ${r.lat != null ? "text-muted-foreground" : "text-destructive"}`}>
                                  {r.lat != null ? "trajet à recalculer" : "adresse non géolocalisée"}
                                </span>
                              )}
                            </p>
                            {toutOuvert && notesVisibles && <p className="text-xs mt-2">{notesVisibles}</p>}
                            {toutOuvert && (Number(r.metrage_m ?? 0) > 0 || r.puissance_borne || r.phase_installation || r.type_pose) && (
                              <p className="text-xs text-muted-foreground mt-2 flex flex-wrap gap-x-3 gap-y-1">
                                {Number(r.metrage_m ?? 0) > 0 && <span>{Number(r.metrage_m)} m</span>}
                                {r.puissance_borne && <span>{r.puissance_borne}</span>}
                                {r.phase_installation && <span>{r.phase_installation}</span>}
                                {r.type_pose && <span>Pose {r.type_pose.toLowerCase()}</span>}
                              </p>
                            )}

                            {toutOuvert && (
                            <p className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-mono">
                              <span
                                className={`px-2 py-0.5 rounded-full border ${
                                  r.origine === "sous_traitance"
                                    ? "border-amber-500/50 text-amber-600 dark:text-amber-400"
                                    : "border-primary/40 text-primary"
                                }`}
                              >
                                {r.partenaire && couleurPartenaire(r.partenaire) && (
                                  <span
                                    className="inline-block h-2.5 w-2.5 rounded-full mr-1.5 align-middle"
                                    style={{ background: couleurPartenaire(r.partenaire)! }}
                                  />
                                )}
                                {r.origine === "sous_traitance"
                                  ? `Sous-traitance${r.partenaire ? ` · ${r.partenaire}` : ""}`
                                  : "Client direct"}
                              </span>
                              <span className="text-muted-foreground">
                                {montantsVisibles ? `${eurosFr(Number(r.montant_ht ?? 0))} HT` : "montant masqué"}{" "}
                                · {FACTU_LABEL[r.statut_facturation] ?? r.statut_facturation}
                              </span>
                            </p>
                            )}

                            {toutOuvert && Array.isArray(r.etiquettes) && r.etiquettes.length > 0 && (
                              <p className="mt-2 flex flex-wrap gap-1.5">
                                {normaliserEtiquettes(r.etiquettes).map((et: string, idx: number) => (
                                  <span
                                    key={`${et}-${idx}`}
                                    className="text-mono text-[10px] px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground border border-border"
                                  >
                                    {et}
                                  </span>
                                ))}
                              </p>
                            )}


                            {/* Suivi en direct : démarrage puis fin de chantier */}
                            {toutOuvert && (
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {!r.demarre_at && !r.termine_at && (
                                <button
                                  type="button"
                                  onClick={() => demarrer.mutate({ id: r.id, demarre: true })}
                                  disabled={demarrer.isPending}
                                  className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm bg-violet-600 text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                                >
                                  <Play className="h-3.5 w-3.5" /> Démarrer les travaux
                                </button>
                              )}
                              {r.demarre_at && !r.termine_at && (
                                <>
                                  <span className="text-mono text-[11px] text-violet-600 dark:text-violet-300">
                                    Démarré à{" "}
                                    {new Date(r.demarre_at).toLocaleTimeString("fr-FR", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setRetourRdv(r as unknown as RetourTravauxRdv)}
                                    className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border-2 border-amber-500 text-amber-600 dark:text-amber-400 inline-flex items-center gap-1.5"
                                  >
                                    <ClipboardCheck className="h-3.5 w-3.5" /> Retour de travaux
                                  </button>
                                  <Link
                                    to="/chantier-rapport/$rdvId"
                                    params={{ rdvId: r.id }}
                                    className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border-2 border-sky-500 text-sky-600 dark:text-sky-400 inline-flex items-center gap-1.5"
                                  >
                                    <ClipboardCheck className="h-3.5 w-3.5" /> Rapport donneur d'ordre
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        !window.confirm(
                                          `Terminer le chantier de ${r.client_nom} ? Un email de fin de chantier sera envoyé.`,
                                        )
                                      )
                                        return;
                                      terminer.mutate({ id: r.id, notifier: true });
                                    }}
                                    disabled={terminer.isPending}
                                    className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm bg-teal-600 text-white inline-flex items-center gap-1.5 disabled:opacity-50"
                                  >
                                    <Flag className="h-3.5 w-3.5" /> Terminer le chantier
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (
                                        window.confirm(
                                          "Annuler le démarrage des travaux ? Le chantier repasse en « confirmé ».",
                                        )
                                      )
                                        demarrer.mutate({ id: r.id, demarre: false });
                                    }}
                                    className="text-mono text-[11px] text-muted-foreground hover:text-destructive"
                                  >
                                    Annuler le démarrage
                                  </button>
                                </>
                              )}
                              {r.termine_at && (
                                <span className="text-mono text-[11px] px-2 py-1 rounded-sm border border-teal-500/50 text-teal-700 dark:text-teal-300 inline-flex items-center gap-1">
                                  <Flag className="h-3 w-3" /> Terminé le{" "}
                                  {new Date(r.termine_at).toLocaleString("fr-FR")}
                                  {r.notif_fin_at ? " · client prévenu" : ""}
                                </span>
                              )}
                              {(r.termine_at || r.statut === "termine" || r.statut === "realise") &&
                                r.statut_facturation === "a_facturer" && (
                                <Link
                                  to="/factures/nouvelle"
                                  search={{ rdv: r.id }}
                                  className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm bg-primary text-primary-foreground inline-flex items-center gap-1.5"
                                >
                                  Facturer le chantier
                                 </Link>
                               )}
                             </div>
                             )}

                            {/* Documents du chantier (dossier déplié) : fiches techniques + PV */}
                            {toutOuvert && (<>
                            <FichesChantier rendezvousId={r.id} />
                            <AttachementsChantier rendezvousId={r.id} />
                            {(r.termine_at || r.statut === "termine" || r.statut === "realise") && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <Button variant="outline" className="min-h-11" onClick={() => setRetourRdv(r as unknown as RetourTravauxRdv)}>
                                  <Camera className="h-4 w-4" /> Corriger les photos
                                </Button>
                                <Button
                                  variant="outline"
                                  className="min-h-11"
                                  disabled={renvoyer.isPending}
                                  onClick={() => renvoyer.mutate(r.id)}
                                >
                                  <Mail className="h-4 w-4" /> {renvoyer.isPending ? "Envoi…" : "Renvoyer le dossier"}
                                </Button>
                              </div>
                            )}
                            {(() => {
                              const pv = pvPourReseau((r as { reseau_client?: string | null }).reseau_client);
                              const termine = Boolean(r.termine_at || r.statut === "termine" || r.statut === "realise");
                              if (pv?.kind === "crm") return <p className="mt-2 text-xs font-semibold text-muted-foreground">Pas de PV : à remplir dans {pv.outil}</p>;
                              if (!pv && !termine) return null;
                              return (
                                <Link to="/chantier-rapport/$rdvId" params={{ rdvId: r.id }} className="mt-2 inline-flex min-h-[40px] items-center gap-1.5 rounded-sm border-2 border-sky-500 px-3 text-xs font-bold text-sky-600 dark:text-sky-400">
                                  <ClipboardCheck className="h-3.5 w-3.5" /> {pv ? `Ouvrir le PV ${pv.cle}` : "Ouvrir le PV / rapport"}
                                </Link>
                              );
                            })()}
                            </>)}

                            {/* Un seul bouton pour gérer tout le dossier */}
                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {modeSelection && (
                                <label
                                  className={`text-mono text-xs font-bold min-h-[44px] px-4 rounded-sm border-2 inline-flex items-center gap-2 cursor-pointer ${
                                    selection.includes(r.id)
                                      ? "border-blue-600 bg-blue-600 text-white"
                                      : "border-blue-500/60 text-blue-700 dark:text-blue-300"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selection.includes(r.id)}
                                    onChange={() => basculerSelection(r.id)}
                                    className="h-5 w-5"
                                  />
                                  {selection.includes(r.id)
                                    ? `Coché n°${selection.indexOf(r.id) + 1}`
                                    : "Faire ensemble"}
                                </label>
                              )}

                              <button
                                type="button"
                                onClick={() => {
                                  setDossier(dossierOuvert ? null : r.id);
                                  if (dossierOuvert) setPanel(null);
                                }}
                                className={`text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1.5 ${
                                  dossierOuvert
                                    ? "border-primary text-primary bg-primary/10"
                                    : "border-border hover:border-primary hover:text-primary"
                                }`}
                              >
                                <Pencil className="h-3.5 w-3.5" /> Gérer le dossier
                               </button>
                               <button
                                 type="button"
                                 onClick={() =>
                                   setOuverts((o) => ({ ...o, [r.id]: !toutOuvert }))
                                 }
                                 className="text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border border-border inline-flex items-center gap-1.5 hover:border-primary hover:text-primary"
                               >
                                 <ChevronDown
                                   className={`h-3.5 w-3.5 transition-transform ${toutOuvert ? "rotate-180" : ""}`}
                                 />
                                 {toutOuvert ? "Replier" : "Déplier le dossier"}
                               </button>
                              {toutOuvert && (<>
                              {(() => {
                                const inclus =
                                  Number(r.metrage_inclus_m ?? 0) ||
                                  metrageInclusDefaut(r.partenaire);
                                const metrage = Math.max(Number(r.metrage_m ?? 0), Number(r.metrage_reel_m ?? 0));
                                const depasse = metrage > inclus;
                                return (
                                  <>
                                    <button
                                      type="button"
                                      disabled={majOptions.isPending}
                                      onClick={() =>
                                        majOptions.mutate({
                                          id: r.id,
                                          retour_repartiteur: !r.retour_repartiteur,
                                        })
                                      }
                                      className={`text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1.5 ${
                                        r.retour_repartiteur
                                          ? "border-primary text-primary bg-primary/10"
                                          : "border-border text-muted-foreground hover:border-primary"
                                      }`}
                                    >
                                      {r.retour_repartiteur ? "☑" : "☐"} Répartiteur / tableau (65 €)
                                    </button>
                                    <button
                                      type="button"
                                      disabled={majOptions.isPending}
                                      onClick={() =>
                                        majOptions.mutate({
                                          id: r.id,
                                          metrage_m: depasse
                                            ? Math.min(metrage, inclus)
                                            : Math.max(metrage, inclus + 1),
                                        })
                                      }
                                      className={`text-mono text-[11px] font-bold min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1.5 ${
                                        depasse
                                          ? "border-primary text-primary bg-primary/10"
                                          : "border-border text-muted-foreground hover:border-primary"
                                      }`}
                                    >
                                      {depasse ? "☑" : "☐"} Métrage &gt; forfait ({inclus} m)
                                      {metrage > 0 && ` · ${metrage} m`}
                                    </button>
                                    <select
                                      aria-label="Donneur d'ordre"
                                      disabled={majOptions.isPending}
                                      value={r.partenaire ?? ""}
                                      onChange={(e) =>
                                        majOptions.mutate({
                                          id: r.id,
                                          partenaire: e.target.value || null,
                                        })
                                      }
                                      className={`text-mono text-[11px] font-bold min-h-[38px] px-2 rounded-sm border bg-background ${
                                        r.partenaire
                                          ? "border-primary text-primary bg-primary/10"
                                          : "border-amber-500/60 text-amber-700 dark:text-amber-300"
                                      }`}
                                    >
                                      <option value="">⚠ Sans donneur d'ordre (client direct)</option>
                                      {(partenaires.data ?? [])
                                        .filter((p) => p.actif)
                                        .map((p) => (
                                          <option key={p.id} value={p.nom}>
                                            {p.nom}
                                          </option>
                                        ))}
                                      {r.partenaire &&
                                        !(partenaires.data ?? []).some(
                                          (p) => p.nom === r.partenaire,
                                        ) && <option value={r.partenaire}>{r.partenaire}</option>}
                                    </select>
                                  </>
                                );
                              })()}
                              </>)}
                              {r.chantier_valide && (
                                <span className="text-mono text-[11px] px-2 py-1 rounded-sm border border-primary/40 text-primary inline-flex items-center gap-1">
                                  <CheckCircle2 className="h-3 w-3" /> Chantier validé
                                  {r.chantier_valide_at
                                    ? ` le ${new Date(r.chantier_valide_at).toLocaleDateString("fr-FR")}`
                                    : ""}
                                </span>
                              )}
                              {v && (
                                <span className="text-mono text-[11px] text-muted-foreground">
                                  Voirie : {VOIRIE_LABEL[v.statut] ?? v.statut}
                                </span>
                              )}
                              {r.origine === "sous_traitance" && (
                                <span
                                  className={`text-mono text-[11px] px-2 py-0.5 rounded-sm border ${
                                    r.materiel_statut === "en_cours"
                                      ? "border-border text-muted-foreground"
                                      : "border-primary/40 text-primary"
                                  }`}
                                >
                                  {MATERIEL_LABELS[
                                    (r.materiel_statut ??
                                      "en_cours") as keyof typeof MATERIEL_LABELS
                                  ] ?? "Matériel en cours"}
                                </span>
                              )}
                            </div>

                            {dossierOuvert && (photosDossier.data?.length ?? 0) > 0 && (
                              <div className="mt-2 border-t border-border pt-2">
                                <p className="text-mono text-[11px] text-muted-foreground inline-flex items-center gap-1">
                                  <Camera className="h-3 w-3" /> Photos déposées (
                                  {photosDossier.data!.length})
                                </p>
                                {(() => {
                                  const photosVisionneuse = photosDossier.data!
                                    .filter((p) => p.url)
                                    .map((p) => ({
                                      id: p.id,
                                      url: p.url!,
                                      libelle:
                                        RETOUR_CATEGORIES_LABELS[p.categorie ?? "autre"] ??
                                        p.legende ??
                                        p.categorie ??
                                        "Autre",
                                    }));
                                  return (
                                    <>
                                      <div className="mt-2 flex gap-2 overflow-x-auto">
                                        {photosVisionneuse.map((p) => (
                                          <button
                                            key={p.id}
                                            type="button"
                                            className="shrink-0 w-24"
                                            title={p.libelle}
                                            onClick={() =>
                                              setPhotoOuverte(
                                                photosVisionneuse.findIndex((x) => x.id === p.id),
                                              )
                                            }
                                          >
                                            <img
                                              src={p.url}
                                              alt={p.libelle}
                                              className="h-20 w-24 cursor-pointer rounded-sm border border-border object-cover"
                                            />
                                            <span className="block text-mono text-[10px] text-muted-foreground mt-1 leading-tight">
                                              {p.libelle}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                      {photoOuverte != null && photosVisionneuse.length > 0 && (
                                        <PhotoLightbox
                                          photos={photosVisionneuse}
                                          index={Math.max(
                                            0,
                                            Math.min(photoOuverte, photosVisionneuse.length - 1),
                                          )}
                                          onIndexChange={setPhotoOuverte}
                                          onClose={() => setPhotoOuverte(null)}
                                        />
                                      )}
                                    </>
                                  );
                                })()}
                              </div>
                            )}

                            {dossierOuvert && (

                              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isDossierPanel ? null : { id: r.id, tab: "dossier" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isDossierPanel
                                      ? "border-primary text-primary"
                                      : "border-primary/50 text-primary hover:border-primary"
                                  }`}
                                >
                                  <ClipboardCheck className="h-3 w-3" /> Dossier complet
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isChantierPanel ? null : { id: r.id, tab: "chantier" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isChantierPanel
                                      ? "border-primary text-primary"
                                      : "border-border hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  <FileCheck2 className="h-3 w-3" /> Validation du chantier
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isVoiriePanel ? null : { id: r.id, tab: "voirie" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isVoiriePanel
                                      ? "border-primary text-primary"
                                      : v?.statut === "obtenue"
                                        ? "border-primary/40 text-primary"
                                        : v?.statut === "refusee"
                                          ? "border-destructive/40 text-destructive"
                                          : "border-border hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  <ShieldCheck className="h-3 w-3" /> Voirie
                                </button>
                                {v?.url && (
                                  <a
                                    href={v.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-mono text-[11px] text-primary hover:underline"
                                  >
                                    Voir le document
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isMontantPanel ? null : { id: r.id, tab: "montant" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isMontantPanel
                                      ? "border-primary text-primary"
                                      : "border-border hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  <Euro className="h-3 w-3" /> Montant & facturation
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isDatePanel ? null : { id: r.id, tab: "date" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isDatePanel
                                      ? "border-primary text-primary"
                                      : r.date_a_confirmer
                                        ? "border-amber-500/60 text-amber-600 dark:text-amber-400"
                                        : "border-border hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  <CalendarClock className="h-3 w-3" />{" "}
                                  {r.date_a_confirmer ? "Fixer la date" : "Modifier la date"}
                                </button>
                                {r.client_email ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      proposerRdv.mutate({
                                        id: r.id,
                                        relance: Boolean(r.rdv_propose_at),
                                      })
                                    }
                                    disabled={proposerRdv.isPending}
                                    className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 disabled:opacity-50 ${
                                      r.rdv_confirme_at
                                        ? "border-emerald-500/60 text-emerald-600 dark:text-emerald-400"
                                        : "border-border hover:border-primary hover:text-primary"
                                    }`}
                                    title="Envoyer au client une proposition de rendez-vous à confirmer"
                                  >
                                    <Mail className="h-3 w-3" />{" "}
                                    {r.rdv_confirme_at
                                      ? `Confirmé le ${new Date(r.rdv_confirme_at).toLocaleDateString("fr-FR")}`
                                      : r.rdv_refuse_at
                                        ? "Nouveau créneau demandé — renvoyer"
                                        : r.rdv_propose_at
                                          ? `Proposé le ${new Date(r.rdv_propose_at).toLocaleDateString("fr-FR")} — relancer`
                                          : "Proposer au client"}
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPanel(isAdressePanel ? null : { id: r.id, tab: "adresse" })
                                  }
                                  className={`text-mono text-[11px] min-h-[38px] px-3 rounded-sm border inline-flex items-center gap-1 ${
                                    isAdressePanel
                                      ? "border-primary text-primary"
                                      : "border-border hover:border-primary hover:text-primary"
                                  }`}
                                >
                                  <MapPin className="h-3 w-3" /> Adresse & technique
                                </button>
                                <button
                                  type="button"
                                  onClick={() => archiver.mutate({ id: r.id, archive: !r.archive })}
                                  disabled={archiver.isPending}
                                  className="text-mono text-[11px] min-h-[38px] px-3 rounded-sm border border-border text-muted-foreground hover:border-primary hover:text-primary inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  {r.archive ? (
                                    <>
                                      <ArchiveRestore className="h-3 w-3" /> Remettre dans le planning
                                    </>
                                  ) : (
                                    <>
                                      <Archive className="h-3 w-3" /> Clôturer le chantier
                                    </>
                                  )}
                                </button>
                                {r.chantier_valide && (
                                  <button
                                    type="button"
                                    onClick={() => valider.mutate({ id: r.id, valide: false })}
                                    className="text-mono text-[11px] text-muted-foreground hover:text-destructive"
                                  >
                                    Annuler la validation
                                  </button>
                                )}
                              </div>
                            )}

                            {r.chantier_commentaire && (
                              <p className="text-xs text-muted-foreground mt-2">
                                Validation : {r.chantier_commentaire}
                              </p>
                            )}
                          </div>
                          <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
                            <select
                              value={r.statut}
                              onChange={(e) =>
                                setStatut.mutate({ id: r.id, statut: e.target.value })
                              }
                              className="bg-input border border-border rounded-sm px-2 py-1.5 text-mono text-xs"
                            >
                              {STATUTS.map((s) => (
                                <option key={s.v} value={s.v}>
                                  {s.l}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Supprimer définitivement le rendez-vous de ${r.client_nom} ? Cette action est irréversible.`,
                                  )
                                ) {
                                  remove.mutate(r.id);
                                }
                              }}
                              aria-label="Supprimer le rendez-vous"

                              className="text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {isDossierPanel && (
                          <form
                            key={`dossier-${r.id}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              const g = (k: string) => String(f.get(k) ?? "").trim();
                              const dateLocal = g("date_debut");
                              const d = new Date(dateLocal);
                              if (Number.isNaN(d.getTime())) {
                                setError("Date de rendez-vous invalide.");
                                return;
                              }
                              if (!g("adresse")) {
                                setError("Merci d'indiquer l'adresse du chantier.");
                                return;
                              }
                              setDossierComplet.mutate({
                                id: r.id,
                                titre: g("titre"),
                                type: optionValue(g("type"), TYPES_INTERVENTION, "installation"),
                                nature_dossier: g("nature_dossier") === "a_preciser" ? null : optionValue(g("nature_dossier"), NATURES_INTERVENTION, "autre"),
                                statut: optionValue(g("statut"), STATUTS_DOSSIER, "planifie"),
                                client_nom: g("client_nom"),
                                reseau_client: g("reseau_client") || null,
                                client_telephone: g("client_telephone") || null,
                                client_email: g("client_email") || null,
                                adresse: g("adresse"),
                                cp_ville: g("cp_ville") || null,
                                date_debut: d.toISOString(),
                                duree_min: Number(g("duree_min") || 120),
                                creneau_fin: g("creneau_fin") || null,
                                technicien: g("technicien") || null,
                                notes: g("notes") || null,
                                origine: optionValue(g("origine"), ORIGINES_DOSSIER, "direct"),
                                partenaire: g("partenaire") || null,
                                montant_ht: Number(g("montant_ht") || 0),
                                tva_pct: Number(g("tva_pct") || 20),
                                statut_facturation: optionValue(g("statut_facturation"), STATUTS_FACTURATION, "a_facturer"),
                                designation: g("designation") || null,
                                etiquettes: parseEtiquettes(g("etiquettes")),
                                metrage_m: Number(g("metrage_m") || 0),
                                retour_repartiteur: g("retour_repartiteur") === "on",
                                puissance_borne: g("puissance_borne") || null,
                                phase_installation: g("phase_installation") || null,
                                type_pose: g("type_pose") || null,
                                sous_traitant_id: g("sous_traitant_id") || null,
                                montant_sous_traitant_ht: g("montant_sous_traitant_ht")
                                  ? Number(g("montant_sous_traitant_ht").replace(",", "."))
                                  : null,
                              });
                            }}
                            className="mt-4 border-t border-border pt-4 grid gap-3 sm:grid-cols-2"
                          >
                            <Field label="Client" name="client_nom" defaultValue={r.client_nom ?? ""} required />
                            <Field label="Client (BUMP, 50FIVE, AMARA, DKV…)" name="reseau_client" defaultValue={r.reseau_client ?? ""} />
                            <Field label="Téléphone" name="client_telephone" defaultValue={r.client_telephone ?? ""} />
                            <Field label="Email" name="client_email" type="email" defaultValue={r.client_email ?? ""} />
                            <Field label="Objet" name="titre" defaultValue={r.titre ?? ""} />
                            <NatureInterventionField value={r.nature_dossier} />
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Type d&apos;intervention</span>
                              <select
                                name="type"
                                defaultValue={r.type}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                {TYPES.map((t) => (
                                  <option key={t.v} value={t.v}>
                                    {t.l}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Statut chantier</span>
                              <select
                                name="statut"
                                defaultValue={r.statut}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                {STATUTS.map((s) => (
                                  <option key={s.v} value={s.v}>
                                    {s.l}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Date & heure</span>
                              <DateAvecJour
                                type="datetime-local"
                                name="date_debut"
                                required
                                defaultValue={new Date(
                                  new Date(r.date_debut).getTime() -
                                    new Date(r.date_debut).getTimezoneOffset() * 60000,
                                )
                                  .toISOString()
                                  .slice(0, 16)}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              />
                            </label>
                            <Field label="Créneau : arrivée au plus tard (facultatif, ex. 16:00)" name="creneau_fin" type="time" defaultValue={r.creneau_fin ?? ""} />
                            <Field label="Durée sur site (min)" name="duree_min" type="number" defaultValue={String(r.duree_min ?? 120)} />
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Technicien</span>
                              <select
                                name="technicien"
                                defaultValue={r.technicien ?? ""}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                <option value="">À attribuer</option>
                                {TECHNICIENS.map((t) => (
                                  <option key={t.id} value={t.nom}>
                                    {t.nom} — départ {t.label}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <SousTraitantFields
                              defaultId={(r as { sous_traitant_id?: string | null }).sous_traitant_id ?? ""}
                              defaultMontant={(r as { montant_sous_traitant_ht?: number | null }).montant_sous_traitant_ht ?? null}
                            />
                            <div className="sm:col-span-2">
                              <AdresseFields
                                required
                                defaultAdresse={r.adresse}
                                defaultCpVille={r.cp_ville ?? ""}
                              />
                            </div>

                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Origine</span>
                              <select
                                name="origine"
                                defaultValue={r.origine ?? "direct"}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                <option value="direct">Client direct</option>
                                <option value="sous_traitance">Sous-traitance / partenaire</option>
                              </select>
                            </label>
                            <Field label="Partenaire / donneur d'ordre" name="partenaire" defaultValue={r.partenaire ?? ""} />
                            <Field label="Montant HT (€)" name="montant_ht" type="number" defaultValue={String(r.montant_ht ?? 0)} />
                            <Field label="TVA (%)" name="tva_pct" type="number" defaultValue={String(r.tva_pct ?? 20)} />
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Facturation</span>
                              <select
                                name="statut_facturation"
                                defaultValue={r.statut_facturation ?? "a_facturer"}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                <option value="a_facturer">À facturer</option>
                                <option value="facture">Facturé</option>
                                <option value="paye">Payé</option>
                              </select>
                            </label>
                            <div className="sm:col-span-2">
                              <Field label="Désignation du chantier" name="designation" defaultValue={r.designation ?? ""} />
                            </div>
                            <Field label="Métrage estimé (m)" name="metrage_m" type="number" defaultValue={String(r.metrage_m ?? 0)} />
                            <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" name="retour_repartiteur" className="h-5 w-5" defaultChecked={Boolean(r.retour_repartiteur)} />Répartiteur / tableau secondaire posé (ENSIO BPU 2.1 — 65 €) · le métrage au-delà du forfait (15 m ENSIO) est facturé automatiquement dans l'attachement</label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Puissance de la borne</span>
                              <select name="puissance_borne" defaultValue={r.puissance_borne ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option value="3,7 kW">3,7 kW — prise renforcée</option><option value="7,4 kW">7,4 kW — standard maison (32A mono)</option><option value="11 kW">11 kW — recharge accélérée</option><option value="22 kW">22 kW — forte puissance (triphasé)</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Alimentation</span>
                              <select name="phase_installation" defaultValue={r.phase_installation ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option>Monophasé</option><option>Triphasé</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Implantation de la borne</span>
                              <select name="type_pose" defaultValue={r.type_pose ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option>Intérieure</option><option>Extérieure</option><option>Sur pied</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">Étiquettes</span>
                              <input
                                name="etiquettes"
                                list="etiquettes-suggestions"
                                defaultValue={Array.isArray(r.etiquettes) ? normaliserEtiquettes(r.etiquettes).join(", ") : ""}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
                              />
                            </label>
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">Notes</span>
                              <textarea
                                name="notes"
                                rows={3}
                                defaultValue={r.notes ?? ""}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              />
                            </label>
                            <div className="sm:col-span-2 flex items-center gap-3">
                              <button
                                type="submit"
                                disabled={setDossierComplet.isPending}
                                className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 disabled:opacity-60"
                              >
                                {setDossierComplet.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                                Enregistrer tout le dossier
                              </button>
                              <span className="text-mono text-xs text-muted-foreground">
                                Un seul bouton pour corriger client, adresse, planning et montant.
                              </span>
                            </div>
                          </form>
                        )}

                        {isChantierPanel && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              valider.mutate({
                                id: r.id,
                                valide: true,
                                par: String(f.get("par") ?? "").trim() || r.technicien || null,
                                commentaire: String(f.get("commentaire") ?? "").trim() || null,
                              });
                            }}
                            className="mt-4 border-t border-border pt-4 grid gap-3 sm:grid-cols-2"
                          >
                            <Field label="Validé par" name="par" defaultValue={r.technicien ?? ""} />
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">
                                Commentaire de fin de chantier
                              </span>
                              <textarea
                                name="commentaire"
                                rows={2}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              />
                            </label>
                            <button
                              type="submit"
                              disabled={valider.isPending}
                              className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 w-fit disabled:opacity-60"
                            >
                              {valider.isPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4" />
                              )}
                              Confirmer la réalisation
                            </button>
                          </form>
                        )}

                        {isAdressePanel && (
                          <form
                            key={`adr-${r.id}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              setAdresse.mutate({
                                id: r.id,
                                adresse: String(f.get("adresse") ?? "").trim(),
                                cp_ville: String(f.get("cp_ville") ?? "").trim() || null,
                              });
                            }}
                            className="mt-4 border-t border-border pt-4 grid gap-3 sm:grid-cols-2"
                          >
                            <AdresseFields
                              required
                              defaultAdresse={r.adresse}
                              defaultCpVille={r.cp_ville ?? ""}
                            />
                            <div className="sm:col-span-2 flex items-center gap-4">
                              <button
                                type="submit"
                                disabled={setAdresse.isPending}
                                className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 w-fit disabled:opacity-60"
                              >
                                {setAdresse.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                                Enregistrer la nouvelle adresse
                              </button>
                              <p className="text-[11px] text-muted-foreground">
                                La carte et le temps de trajet seront recalculés automatiquement.
                              </p>
                            </div>
                          </form>
                        )}

                        {isDatePanel && (
                          <form
                            key={`date-${r.id}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              const val = String(f.get("date_debut") ?? "");
                              const d = new Date(val);
                              if (Number.isNaN(d.getTime())) {
                                setError("Date de rendez-vous invalide.");
                                return;
                              }
                              appliquer.mutate([{ id: r.id, date_debut: d.toISOString() }]);
                              setPanel(null);
                            }}
                            className="mt-4 border-t border-border pt-4 grid gap-3 sm:grid-cols-2"
                          >
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">
                                Date et heure du rendez-vous
                              </span>
                              <DateAvecJour
                                type="datetime-local"
                                name="date_debut"
                                required
                                defaultValue={
                                  r.date_a_confirmer
                                    ? ""
                                    : new Date(
                                        new Date(r.date_debut).getTime() -
                                          new Date(r.date_debut).getTimezoneOffset() * 60000,
                                      )
                                        .toISOString()
                                        .slice(0, 16)
                                }
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              />
                            </label>
                            <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                              <button
                                type="submit"
                                disabled={appliquer.isPending}
                                className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 w-fit disabled:opacity-60"
                              >
                                {appliquer.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                                Enregistrer la date
                              </button>
                              <p className="text-[11px] text-muted-foreground">
                                La date apparaît aussitôt dans l&apos;agenda du partenaire et du
                                client.
                              </p>
                            </div>
                          </form>
                        )}

                        {isMontantPanel && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const f = new FormData(e.currentTarget);
                              const g = (k: string) => String(f.get(k) ?? "").trim();
                              setFacturation.mutate({
                                id: r.id,
                                origine: g("origine") as "direct" | "sous_traitance",
                                partenaire: g("partenaire") || null,
                                montant_ht: Number(g("montant_ht") || 0),
                                tva_pct: Number(g("tva_pct") || 20),
                                statut_facturation: g("statut_facturation") as
                                  | "a_facturer"
                                  | "facture"
                                  | "paye",
                                designation: g("designation") || null,
                                etiquettes: parseEtiquettes(g("etiquettes")),
                                metrage_m: Number(g("metrage_m") || 0),
                                retour_repartiteur: g("retour_repartiteur") === "on",
                                puissance_borne: g("puissance_borne") || null,
                                phase_installation: g("phase_installation") || null,
                                type_pose: g("type_pose") || null,
                              });

                            }}
                            className="mt-4 pt-4 border-t border-border grid gap-3 sm:grid-cols-2"
                          >
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">
                                Origine
                              </span>
                              <select
                                name="origine"
                                defaultValue={r.origine ?? "direct"}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                <option value="direct">Client direct</option>
                                <option value="sous_traitance">Sous-traitance / partenaire</option>
                              </select>
                            </label>
                            <Field
                              label="Partenaire / donneur d'ordre"
                              name="partenaire"
                              defaultValue={r.partenaire ?? ""}
                            />
                            <Field
                              label="Montant HT (€)"
                              name="montant_ht"
                              type="number"
                              defaultValue={String(r.montant_ht ?? 0)}
                            />
                            <Field
                              label="TVA (%)"
                              name="tva_pct"
                              type="number"
                              defaultValue={String(r.tva_pct ?? 20)}
                            />
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">
                                Facturation
                              </span>
                              <select
                                name="statut_facturation"
                                defaultValue={r.statut_facturation ?? "a_facturer"}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                <option value="a_facturer">À facturer</option>
                                <option value="facture">Facturé</option>
                                <option value="paye">Payé</option>
                              </select>
                            </label>
                            <div className="sm:col-span-2">
                              <Field
                                label="Désignation du chantier"
                                name="designation"
                                defaultValue={r.designation ?? ""}
                                placeholder="Ex. Inter de Rennes — prestation pour PureEnergie"
                              />
                            </div>
                            <Field label="Métrage estimé (m)" name="metrage_m" type="number" defaultValue={String(r.metrage_m ?? 0)} />
                            <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" name="retour_repartiteur" className="h-5 w-5" defaultChecked={Boolean(r.retour_repartiteur)} />Répartiteur / tableau secondaire posé (ENSIO BPU 2.1 — 65 €) · le métrage au-delà du forfait (15 m ENSIO) est facturé automatiquement dans l'attachement</label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Puissance de la borne</span>
                              <select name="puissance_borne" defaultValue={r.puissance_borne ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option value="3,7 kW">3,7 kW — prise renforcée</option><option value="7,4 kW">7,4 kW — standard maison (32A mono)</option><option value="11 kW">11 kW — recharge accélérée</option><option value="22 kW">22 kW — forte puissance (triphasé)</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Alimentation</span>
                              <select name="phase_installation" defaultValue={r.phase_installation ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option>Monophasé</option><option>Triphasé</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Implantation de la borne</span>
                              <select name="type_pose" defaultValue={r.type_pose ?? "À définir"} className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm">
                                <option>Intérieure</option><option>Extérieure</option><option>Sur pied</option><option>À définir</option>
                              </select>
                            </label>
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">
                                Étiquettes (séparées par des virgules)
                              </span>
                              <input
                                name="etiquettes"
                                list="etiquettes-suggestions"
                                defaultValue={
                                  Array.isArray(r.etiquettes) ? normaliserEtiquettes(r.etiquettes).join(", ") : ""
                                }
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
                              />
                              <span className="mt-2 flex flex-wrap gap-1.5">
                                {ETIQUETTES_SUGGEREES.map((et) => (
                                  <span
                                    key={et}
                                    className="text-mono text-[10px] px-2 py-0.5 rounded-full border border-border text-muted-foreground"
                                  >
                                    {et}
                                  </span>
                                ))}
                              </span>
                            </label>

                            <div className="sm:col-span-2 flex items-center gap-3">
                              <button
                                type="submit"
                                disabled={setFacturation.isPending}
                                className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 disabled:opacity-60"
                              >
                                {setFacturation.isPending && (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                )}
                                Enregistrer
                              </button>
                              <span className="text-mono text-xs text-muted-foreground">
                                Total TTC :{" "}
                                {eurosFr(
                                  Number(r.montant_ht ?? 0) * (1 + Number(r.tva_pct ?? 20) / 100),
                                )}
                              </span>
                            </div>
                          </form>
                        )}

                        {isVoiriePanel && (
                          <form
                            onSubmit={(e) => onVoirieSubmit(e, r.id, v?.id)}
                            className="mt-4 border-t border-border pt-4 grid gap-3 sm:grid-cols-2"
                          >
                            <label className="block">
                              <span className="text-mono text-xs text-muted-foreground">Statut</span>
                              <select
                                name="statut"
                                defaultValue={v?.statut ?? "en_attente"}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              >
                                {VOIRIE_STATUTS.map((s) => (
                                  <option key={s.v} value={s.v}>
                                    {s.l}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <Field
                              label="Référence de l'arrêté"
                              name="reference"
                              defaultValue={v?.reference ?? ""}
                            />
                            <Field
                              label="Autorité (mairie, métropole…)"
                              name="autorite"
                              defaultValue={v?.autorite ?? ""}
                            />
                            <Field
                              label="Date de demande"
                              name="date_demande"
                              type="date"
                              defaultValue={v?.date_demande ?? ""}
                            />
                            <Field
                              label="Date d'obtention"
                              name="date_obtention"
                              type="date"
                              defaultValue={v?.date_obtention ?? ""}
                            />
                            <Field
                              label="Valable jusqu'au"
                              name="date_fin"
                              type="date"
                              defaultValue={v?.date_fin ?? ""}
                            />
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">
                                Document (PDF ou photo, 8 Mo max.)
                              </span>
                              <input
                                type="file"
                                name="document"
                                accept="application/pdf,image/jpeg,image/png,image/webp"
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block sm:col-span-2">
                              <span className="text-mono text-xs text-muted-foreground">Notes</span>
                              <textarea
                                name="notes"
                                rows={2}
                                defaultValue={v?.notes ?? ""}
                                className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
                              />
                            </label>
                            <div className="sm:col-span-2 flex items-center gap-4">
                              <button
                                type="submit"
                                disabled={saveVoirieMut.isPending}
                                className="hero-grad text-primary-foreground text-mono text-xs px-4 py-2.5 rounded-sm inline-flex items-center gap-2 disabled:opacity-60"
                              >
                                {saveVoirieMut.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Upload className="h-4 w-4" />
                                )}
                                Enregistrer l'autorisation
                              </button>
                              {v && (
                                <button
                                  type="button"
                                  onClick={() => removeVoirie.mutate(v.id)}
                                  className="text-mono text-xs text-muted-foreground hover:text-destructive"
                                >
                                  Supprimer
                                </button>
                              )}
                              {error && (
                                <p className="text-mono text-xs text-destructive">{error}</p>
                              )}
                            </div>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </section>
        </div>

        <aside className="w-full min-w-0 max-w-full space-y-6">
          <MobileSectionTrigger
            label="Agenda"
            count={rows.length}
            open={!modeIntervention || mobileSections.agenda}
            onToggle={() => toggleMobileSection("agenda")}
          />
          <div className={`min-w-0 ${modeIntervention && !mobileSections.agenda ? "hidden md:block" : ""}`}>
            <AgendaMois
              events={rows.map((r) => ({
                id: r.id,
                date_debut: r.date_debut,
                duree_min: r.duree_min,
                client_nom: r.client_nom,
                titre: r.titre,
                cp_ville: r.cp_ville,
                statut: r.statut,
                distance_km: r.distance_km,
                phase_installation: r.phase_installation,
              }))}
              activeId={active}
              onSelectEvent={setActive}
              onPickDay={(iso) => {
                setPrefillDate(iso);
                setOpen(true);
              }}
            />
          </div>

          <MobileSectionTrigger
            label={tourneeAff.etapes.length > 1 ? "Tournée du jour" : "Trajet du jour"}
            count={tourneeAff.etapes.length}
            open={!modeIntervention || mobileSections.trajet}
            onToggle={() => toggleMobileSection("trajet")}
          />
          <div className={`w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5 ${modeIntervention && !mobileSections.trajet ? "hidden md:block" : ""}`}>
            <h2 className="text-mono text-xs font-bold uppercase tracking-[0.14em] mb-3 flex items-center gap-2">
              <RouteIcon className="h-4 w-4 text-primary" />
              {tourneeAff.etapes.length > 1 ? "Tournée du jour optimisée" : "Trajet du jour"}
              {tourneeReel.data && !tourneeReel.data.estime && (
                <span className="text-[10px] font-bold text-primary normal-case tracking-normal bg-primary/10 px-1.5 py-0.5 rounded-full">
                  itinéraires réels
                </span>
              )}
            </h2>
            <div className="mb-3 flex flex-wrap gap-2">
              {TECHNICIENS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDepartId(t.id)}
                  className={`min-w-0 w-full sm:w-auto sm:max-w-[280px] text-left border rounded-lg px-3 py-2 text-xs transition ${
                    depart.id === t.id
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <span className="block font-semibold">{t.nom}</span>
                  <span className="block truncate text-muted-foreground">Départ {t.adresse}</span>
                </button>
              ))}
            </div>
            {joursDispo.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {joursDispo.map((j) => (
                  <button
                    key={j.key}
                    type="button"
                    onClick={() => setJourSel(j.key)}
                    className={`text-mono text-[11px] px-2 py-1 rounded-full border transition ${
                      jourActif?.key === j.key
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {j.label} · {j.stops.length}
                  </button>
                ))}
              </div>
            )}
            {tourneeAff.etapes.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun chantier géolocalisé ce jour-là pour {depart.nom}.
              </p>
            ) : (
              <>
                <ol className="space-y-1.5">
                  {tourneeAff.etapes.map((e) => (
                    <li
                      key={e.id}
                      onMouseEnter={() => setActive(e.id)}
                      onClick={() => setActive(e.id)}
                      className={`flex items-center gap-2.5 text-sm rounded-lg px-2 py-1.5 cursor-pointer transition ${
                        active === e.id ? "bg-primary/12" : "hover:bg-muted/70"
                      }`}
                    >
                      <span className="text-mono text-[11px] font-bold w-6 h-6 rounded-full hero-grad text-primary-foreground grid place-items-center shrink-0">
                        {e.ordre}
                      </span>
                      <span className="truncate font-semibold">{e.label}</span>
                      <span className="ml-auto text-mono text-xs font-bold text-muted-foreground shrink-0">
                        +{e.km} km
                      </span>
                    </li>
                  ))}
                </ol>

                <div className="mt-4 pt-3 border-t border-border space-y-1.5 text-mono text-xs">
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">
                      {tourneeAff.etapes.length > 1
                        ? `${jourActif?.label ?? "Journée"} · ${tourneeAff.etapes.length} chantiers`
                        : `Aller-retour depuis ${depart.label}`}
                    </span>
                    <span>
                      {tourneeAff.kmTotal} km · {dureeFr(tourneeAff.minutes)}
                    </span>
                  </p>
                  {tourneeAff.etapes.length > 1 && (
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">Un aller-retour par chantier</span>
                      <span>{tourneeAff.kmDirect} km</span>
                    </p>
                  )}
                  {tourneeAff.etapes.length > 1 && tourneeAff.kmDirect > tourneeAff.kmTotal && (
                    <p className="flex justify-between text-primary">
                      <span className="inline-flex items-center gap-1">
                        <Fuel className="h-3.5 w-3.5" /> Économie estimée
                      </span>
                      <span>
                        {tourneeAff.kmDirect - tourneeAff.kmTotal} km · {economie.litres} L ·{" "}
                        {economie.euros} €
                      </span>
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <MobileSectionTrigger
            label="Programme des tournées"
            open={!modeIntervention || mobileSections.programme}
            onToggle={() => toggleMobileSection("programme")}
          />
          <div className={`w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5 ${modeIntervention && !mobileSections.programme ? "hidden md:block" : ""}`}>
            <h2 className="text-mono text-xs font-bold uppercase tracking-[0.14em] mb-1 flex items-center gap-2">
              <RouteIcon className="h-4 w-4 text-primary" /> Programme des tournées
            </h2>
            <p className="text-xs text-muted-foreground mb-3">
              Répartit les chantiers sur plusieurs journées en suivant les secteurs : au-delà de
              150 km, la journée prévoit une nuitée sur place.
            </p>
            <div className="flex flex-wrap items-end gap-2 mb-3">
              <div className="flex items-center gap-2 bg-muted/30 px-2 py-1.5 rounded-sm border border-border mr-2">
                <span className="text-mono text-[10px] text-muted-foreground uppercase font-bold">Horizon</span>
                <input
                  type="number"
                  min="1"
                  max="365"
                  value={horizon}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    if (!isNaN(v)) {
                      setHorizon(Math.min(365, Math.max(1, v)));
                      setCampagneOn(true);
                    }
                  }}
                  className="w-12 bg-transparent border-none text-xs text-mono text-primary font-bold focus:ring-0 p-0 text-center"
                />
                <span className="text-[10px] text-muted-foreground uppercase font-bold">Jours</span>
              </div>
              {[1, 3, 7, 14, 30, 60, 90].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    setHorizon(h);
                    setCampagneOn(true);
                  }}
                  className={`text-mono text-[11px] px-2.5 py-1.5 rounded-sm border transition ${
                    campagneOn && horizon === h
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/50"
                  }`}
                >
                  Sur {h} jours
                </button>
              ))}
              <label className="w-full sm:min-w-[150px] sm:flex-1 sm:max-w-[210px]">
                <span className="mb-1 block text-mono text-[10px] text-muted-foreground">
                  Durée libre
                </span>
                <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center overflow-hidden rounded-sm border border-border bg-background focus-within:border-primary">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={horizon}
                    onChange={(e) => {
                      const valeur = Number(e.target.value);
                      if (Number.isFinite(valeur)) setHorizon(Math.min(365, Math.max(1, valeur)));
                    }}
                    onFocus={() => setCampagneOn(true)}
                    className="min-h-[42px] min-w-0 bg-transparent px-3 text-sm outline-none"
                    aria-label="Nombre de jours à planifier"
                  />
                  <span className="pr-3 text-mono text-[10px] text-muted-foreground">jours</span>
                </span>
              </label>
              <button
                type="button"
                onClick={() => setCampagneOn((v) => !v)}
                className="hero-grad text-primary-foreground text-mono text-[11px] px-3 py-1.5 rounded-sm"
              >
                {campagneOn ? "Masquer" : "Programmer les tournées"}
              </button>
            </div>
            {campagneOn &&
              (!campagne || !campagne.jours.length ? (
                <p className="text-sm text-muted-foreground">
                  Aucun chantier à répartir pour {depart.nom}.
                </p>
              ) : (
                <>
                  <ol className="space-y-2">
                    {campagne.jours.map((j) => (
                      <li key={j.jour} className="text-sm border border-border rounded-lg p-2.5">
                        <p className="flex items-center gap-2">
                          <span className="text-mono text-[11px] font-bold w-6 h-6 rounded-full hero-grad text-primary-foreground grid place-items-center shrink-0">
                            J{j.jour}
                          </span>
                          <span className="font-semibold truncate">{j.secteur}</span>
                          <span className="ml-auto text-mono text-xs text-muted-foreground shrink-0">
                            +{j.km} km
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {j.stops.map((s) => s.label).join(" · ")}
                        </p>
                        {j.nuitee && (
                          <p className="text-mono text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                            Nuitée sur place conseillée
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-3 pt-3 border-t border-border space-y-1.5 text-mono text-xs">
                    <p className="flex justify-between">
                      <span className="text-muted-foreground">
                        {campagne.jours.length} journées · {campagne.nuitees} nuitée(s)
                      </span>
                      <span>{campagne.kmTotal} km</span>
                    </p>
                    {campagne.kmSepares > campagne.kmTotal && (
                      <p className="flex justify-between text-primary">
                        <span className="inline-flex items-center gap-1">
                          <Fuel className="h-3.5 w-3.5" /> Économie estimée
                        </span>
                        <span>{campagne.kmSepares - campagne.kmTotal} km</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const items = campagne.jours.flatMap((j) =>
                        j.stops.map((stop, i) => {
                          const d = new Date();
                          d.setDate(d.getDate() + j.jour);
                          d.setHours(8 + i * 3, 0, 0, 0);
                          return { id: stop.id, date_debut: d.toISOString() };
                        }),
                      );
                      if (!items.length) return;
                      if (
                        !window.confirm(
                          `Appliquer ce programme ? ${items.length} rendez-vous seront replanifiés aux dates proposées.`,
                        )
                      )
                        return;
                      appliquer.mutate(items);
                    }}
                    disabled={appliquer.isPending}
                    className="mt-3 w-full hero-grad text-primary-foreground text-mono text-[11px] font-bold min-h-[42px] rounded-sm disabled:opacity-60"
                  >
                    {appliquer.isPending
                      ? "Application en cours…"
                      : "Appliquer ce programme aux rendez-vous"}
                  </button>
                </>
              ))}
          </div>

          {grappes.length > 0 && (
            <>
            <MobileSectionTrigger
              label="Chantiers proches"
              count={grappes.length}
              open={!modeIntervention || mobileSections.proches}
              onToggle={() => toggleMobileSection("proches")}
            />
            <div className={`w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5 ${modeIntervention && !mobileSections.proches ? "hidden md:block" : ""}`}>
              <h2 className="text-mono text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground mb-3">
                Chantiers proches (moins de 25 km)
              </h2>
              <ul className="space-y-3">
                {grappes.map((g, i) => (
                  <li key={i} className="text-sm">
                    <p className="text-mono text-xs text-primary">
                      Secteur {i + 1} · {g.length} chantiers
                    </p>
                    <p className="text-muted-foreground text-xs mt-1">
                      {g.map((s) => s.label).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            </>
          )}
        </aside>
      </div>

      </div>

      {retourRdv && (
        <RetourTravauxSheet rdv={retourRdv} photosSeulement={Boolean((retourRdv as { termine_at?: string | null; statut?: string }).termine_at || ["termine", "realise"].includes((retourRdv as { statut?: string }).statut ?? ""))} onClose={() => setRetourRdv(null)} onCloture={ouvrirSuivantApresCloture} />
      )}
      {cartePleinEcran && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background p-3 sm:p-5" role="dialog" aria-label="Carte des interventions en grand">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-mono flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em]">
                <MapPin className="h-4 w-4 text-primary" /> Carte des interventions ({points.length})
              </h2>
              <Button
                type="button"
                size="sm"
                variant={geoActive ? "default" : "outline"}
                className="h-9 gap-1.5 text-xs font-bold"
                onClick={() => setGeoActive((v) => !v)}
              >
                <LocateFixed className="h-4 w-4" /> {geoActive ? "Position en direct active" : "Ma position en direct"}
              </Button>
            </div>
            <Button type="button" size="sm" variant="outline" className="h-9 gap-1.5 font-bold" onClick={() => setCartePleinEcran(false)}>
              <Minimize2 className="h-4 w-4" /> Fermer le grand écran
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border">
            <InterventionsMap
              markers={points}
              activeId={active}
              onSelect={(id) => {
                choisirDepuisCarte(id);
                choisirMission(id);
              }}
              height={Math.max(520, typeof window !== "undefined" ? window.innerHeight - 130 : 720)}
              scrollWheelZoom
              selectionMode={modeSelection}
              selectedIds={selection}
              onToggleSelect={basculerSelection}
              onAssign={(id, tech) => affecter.mutate({ id, technicien: tech })}
              techniciens={techsTerrain}
              onAssignTechnicien={(id, technicien_id, nom) => affecterDepuisCarte.mutate({ id, technicien_id, nom })}
              positionLive={positionLive}
              routeCoords={modeSelection ? (itineraireGroupe.data?.arrivee.coords ?? null) : (trajetChoisi?.coords ?? null)}
              routeEstime={modeSelection ? (itineraireGroupe.data?.arrivee.indisponible ?? false) : (itineraire.data?.estime ?? false)}
              tourneeCoords={modeSelection ? null : (tourneeReel.data?.coords ?? null)}
              visible
            />
          </div>
        </div>
      )}
      {importOpen && (
        <ImportRdvDialog
          partenaires={(partenaires.data ?? []).map((p) => p.nom)}
          existants={list.data ?? []}
          onClose={() => setImportOpen(false)}
          onDone={() => {
            setSuggestionDepuis(Date.now() - 10 * 60_000);
            refresh();
          }}
        />
      )}
    </ProShell>
  );
}

function MobileSectionTrigger({
  label,
  count,
  open,
  onToggle,
}: {
  label: string;
  count?: number;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className="mx-auto grid min-h-12 w-full min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 rounded-xl border border-border bg-card px-4 text-left md:hidden"
      aria-expanded={open}
    >
      <span className="min-w-0 truncate font-bold">{label}</span>
      {typeof count === "number" && (
        <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
          {count}
        </span>
      )}
      <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );
}

function EtapeMission({
  titre,
  detail,
  etat,
  icone,
  dernier = false,
  children,
}: {
  titre: string;
  detail?: string;
  etat: "termine" | "active" | "attente";
  icone: React.ReactNode;
  dernier?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 ${dernier ? "" : "pb-6"}`}>
      {!dernier && <span className={`absolute left-[15px] top-8 h-[calc(100%-1rem)] w-0.5 ${etat === "termine" ? "bg-emerald-500" : "bg-border"}`} />}
      <span className={`relative z-10 grid h-8 w-8 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4 ${etat === "termine" ? "bg-emerald-500 text-slate-50" : etat === "active" ? "bg-blue-600 text-slate-50 ring-4 ring-blue-100 dark:ring-blue-950" : "bg-muted text-muted-foreground"}`}>
        {etat === "termine" ? <CheckCircle2 /> : icone}
      </span>
      <div className={`min-w-0 max-w-full overflow-hidden rounded-lg p-3 ${etat === "active" ? "border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30" : ""}`}>
        <h4 className={`break-words font-bold ${etat === "attente" ? "text-muted-foreground" : "text-foreground"}`}>{titre}</h4>
        <p className="mt-0.5 break-words text-xs text-muted-foreground">{detail}</p>
        {children}
      </div>
    </div>
  );
}

function Bilan({ label, valeur }: { label: string; valeur: string }) {
  return (
    <div className="rounded-lg border border-border bg-background p-4">
      <p className="text-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
      <p className="text-2xl font-bold mt-2">{valeur}</p>
    </div>
  );
}

function Legende({ color, label }: { color: string; label: string }) {

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function FieldInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return props.type === "date" || props.type === "datetime-local" ? <DateAvecJour {...props} /> : <input {...props} />;
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
  defaultValue,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
}) {
  return (
    <label className="block">
      <span className="text-mono text-xs text-muted-foreground">{label}</span>
      <FieldInput
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        defaultValue={defaultValue}
        className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm focus:outline-none focus:border-primary"
      />
    </label>
  );
}


/** Affectation d'un dossier à un sous-traitant (qui ne voit que ses dossiers). */
function SousTraitantFields({ defaultId, defaultMontant }: { defaultId: string; defaultMontant: number | null }) {
  const lister = useServerFn(listPartenaires);
  const q = useQuery({ queryKey: ["partenaires"], queryFn: () => lister() });
  const sts = (q.data ?? []).filter((p) => p.type === "sous_traitant" && p.actif);
  return (
    <>
      <label className="block">
        <span className="text-mono text-xs text-muted-foreground">Sous-traitant affecté</span>
        <select
          name="sous_traitant_id"
          defaultValue={defaultId}
          key={`${defaultId}-${sts.length}`}
          className="mt-2 w-full bg-input border border-border rounded-sm px-3 py-2.5 text-sm"
        >
          <option value="">Aucun (réalisé par nous)</option>
          {sts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nom}{p.base_adresse ? "" : " — base non définie"}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Montant payé au sous-traitant (HT €)"
        name="montant_sous_traitant_ht"
        type="number"
        defaultValue={defaultMontant != null ? String(defaultMontant) : ""}
      />
    </>
  );
}
