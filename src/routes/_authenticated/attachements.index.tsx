import { estAttachementCloture, statutAttachement } from "@/lib/attachement-classement";
import { etatEnvoi, LIBELLE_ENVOI, nomsAttachement, type EtatEnvoi } from "@/lib/attachement-envoi";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, ClipboardList, Euro, FileText, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { LignesAttachement, nouvelleLigne, optionsChantiers, type LigneAtt } from "@/components/LignesAttachement";
import { RetourTravauxAttachement } from "@/components/RetourTravauxAttachement";
import { ProShell } from "@/components/ProShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supprimerAttachement, convertirAttachementEnFacture, copieEquipeAttachements, marquerAttachementsEnvoyes, marquerSuiviFacturation, createAttachement, envoyerAttachementsGroupes, listAttachements, type ChantierLigne, type SansChantierLigne } from "@/lib/attachements.functions";
import { useEnvoiConfirme } from "@/lib/confirm-envoi";
import { listBordereau, listChantiersAAttacher, listDonneurs } from "@/lib/bordereau.functions";
import { euro } from "@/lib/company";
import { receptionnerChantiers } from "@/lib/planning.functions";
import { toast } from "sonner";
import { precisionReseauClient } from "@/lib/reseau-client";
import { supplementsEnsio } from "@/lib/supplements-ensio";
import { normaliserArticlesRetour } from "@/lib/pre-attachement";
import { ReseauClientBadge } from "@/components/ReseauClientBadge";
import { AttachementsPeriode } from "@/components/AttachementsPeriode";
import { TelechargerAttachements } from "@/components/TelechargerAttachements";
import { CreerAttachementTs } from "@/components/CreerAttachementTs";
import { RechercheDocuments } from "@/components/RechercheDocuments";
import { DoublonsAttachements } from "@/components/DoublonsAttachements";
import { RegrouperAttachements } from "@/components/RegrouperAttachements";
import type { DoublonTrouve } from "@/lib/attachements.functions";
import { CHOIX_PERIODE_DEFAUT, correspondTexte, dateDansPeriode, periodeRecherche, type ChoixPeriode } from "@/lib/recherche-periode";
import { ChoixMarcheIcr } from "@/components/ChoixMarcheIcr";
import { prixIcrParMarche, bordereauDesChantiers, type MarcheIcr, METRES_INCLUS, REF_CABLE, cleBordereau, labelBordereau, prixDuClient, type CleBordereau } from "@/lib/bordereau-donneur";

export const Route = createFileRoute("/_authenticated/attachements/")({
  head: () => ({ meta: [{ title: "Attachements de pose de bornes — IRVE Technologie" }, { name: "description", content: "Créer, envoyer et facturer les attachements de pose de bornes ENSIO et les autres travaux." }, { name: "robots", content: "noindex" }, { property: "og:title", content: "Attachements de pose de bornes — IRVE Technologie" }, { property: "og:description", content: "Gestion des attachements de pose de bornes et des travaux." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  validateSearch: (s: Record<string, unknown>): { rdv?: string } => ({ rdv: typeof s.rdv === "string" ? s.rdv : undefined }),
  component: AttachementsPage,
});

const today = () => new Date().toISOString().slice(0, 10);
/** Lundi et dimanche de la semaine d'une date. */
const semaine = (date: string) => { const d = new Date(`${date}T12:00:00`); const j = (d.getDay() + 6) % 7; d.setDate(d.getDate() - j); const lundi = d.toISOString().slice(0, 10); d.setDate(d.getDate() + 6); return { lundi, dimanche: d.toISOString().slice(0, 10) }; };
const numSemaine = (date: string) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d.getTime() - w1.getTime()) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7); };
/** « 45 jours fin de mois » : date + délai, puis dernier jour du mois. */
const finDeMois = (date: string) => { const d = new Date(`${date}T12:00:00`); return new Date(d.getFullYear(), d.getMonth() + 1, 0, 12).toISOString().slice(0, 10); };
const addDays = (date: string, days: number) => { const d = new Date(`${date}T00:00:00`); if (Number.isNaN(d.getTime())) return date; d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const plusJours = (n: number) => addDays(today(), n);
const diffDays = (from: string, to: string) => { const n = Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 864e5); return Number.isFinite(n) && n > 0 ? n : 60; };
type Line = LigneAtt;
/** Texte de confirmation quand un attachement semblable existe déjà. */
const messageDoublon = (quoi: string, d: DoublonTrouve[]) => `Attention, doublon possible pour ${quoi} :\n\n${d.map((x) => `• ${x.numero} — ${x.noms.length ? x.noms.join(", ") : "aucun chantier relié"} — ${euro(x.total_ht)} HT (${x.facture ? "facturé" : x.envoye ? "envoyé" : "pas encore envoyé"})`).join("\n")}\n\nCréer quand même ce nouvel attachement ?`;
const newLine = nouvelleLigne;
const estFini = (r: any) => Boolean(r.termine_at || r.chantier_valide || ["termine", "realise"].includes(r.statut));
/** Précision affichée sur la feuille et dans la liste. */
const etatChantier = (r: any) => (estFini(r) ? "Travaux terminés, retour travaux envoyé" : "Travaux planifiés, pas encore réalisés");

function AttachementsPage() {
  const navigate = useNavigate(); const qc = useQueryClient();
  const listFn = useServerFn(listAttachements); const createFn = useServerFn(createAttachement);
  const donneursFn = useServerFn(listDonneurs); const bordereauFn = useServerFn(listBordereau); const chantiersFn = useServerFn(listChantiersAAttacher);
  const [cle, setCle] = useState<CleBordereau | null>("axians"); const [finMois, setFinMois] = useState(false); const [semaineDu, setSemaineDu] = useState(today()); const [importEnCours, setImportEnCours] = useState(false);
  const list = useQuery({ queryKey: ["attachements"], queryFn: () => listFn() });
  const convertirFn = useServerFn(convertirAttachementEnFacture); const qcFact = useQueryClient();
  const [aFacturer, setAFacturer] = useState<string[]>([]); const [factEnCours, setFactEnCours] = useState<string | null>(null);
  const facturable = (a: any) => !a.facture_id && a.statut !== "annule";
  const selectionnable = (a: any) => a.statut !== "annule";
  const receptionnerFn = useServerFn(receptionnerChantiers); const [recEnCours, setRecEnCours] = useState(false);
  const selection = (list.data ?? []).filter((a) => aFacturer.includes(a.id));
  const aFacturerSel = selection.filter(facturable).map((a) => a.id);
  const chantiersSel = [...new Set(selection.flatMap((a: any) => (a.chantiers ?? []).filter((c: any) => !c.receptionne_at).map((c: any) => c.id as string)))];
  const totalSel = selection.reduce((t, a) => t + Number(a.total_ht ?? 0), 0);
  async function receptionnerSelection() {
    if (!chantiersSel.length) return;
    setRecEnCours(true);
    try { const r = await receptionnerFn({ data: { ids: chantiersSel, receptionne: true } }); toast.success(`${r.nb} chantier(s) réceptionné(s)`); setAFacturer([]); await qcFact.invalidateQueries({ queryKey: ["attachements"] }); void qcFact.invalidateQueries({ queryKey: ["dashboard"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Réception impossible, réessayez."); }
    finally { setRecEnCours(false); }
  }
  async function facturerSelection() {
    if (!aFacturerSel.length || !window.confirm(`Transformer ${aFacturerSel.length} attachement(s) en facture ? (aucun envoi au client)`)) return;
    let ok = 0; const erreurs: string[] = [];
    for (const id of aFacturerSel) { const a = (list.data ?? []).find((x) => x.id === id); setFactEnCours(`${ok + erreurs.length + 1} / ${aFacturerSel.length}…`); try { await convertirFn({ data: { id } }); ok++; } catch (e) { erreurs.push(`${a?.numero ?? id} : ${(e as Error).message}`); } }
    setFactEnCours(null); setAFacturer([]); await qcFact.invalidateQueries({ queryKey: ["attachements"] });
    window.alert(`${ok} facture(s) créée(s).${erreurs.length ? "\nNon transformés :\n" + erreurs.join("\n") : ""}`);
  }
  const donneurs = useQuery({ queryKey: ["donneurs-ordre"], queryFn: () => donneursFn() });
  const bordereau = useQuery({ queryKey: ["bordereau"], queryFn: () => bordereauFn() });
  const [vue, setVue] = useState<"actifs" | "archives" | "tous">("actifs");
  const [filtreEnvoi, setFiltreEnvoi] = useState<EtatEnvoi | "tous">("tous");
  const [clientOuvert, setClientOuvert] = useState<string | null>(null);
  const [search, setSearch] = useState(""); const [choixPeriode, setChoixPeriode] = useState<ChoixPeriode>(CHOIX_PERIODE_DEFAUT); const [open, setOpen] = useState(false); const [error, setError] = useState<string | null>(null);
  const [catalogue, setCatalogue] = useState("");
  const [marcheIcr, setMarcheIcr] = useState<MarcheIcr | null>(null);
  const [donneurId, setDonneurId] = useState("");
  const [form, setForm] = useState({ client_nom: "", client_email: "", client_telephone: "", client_adresse: "", client_cp_ville: "", numero_ticket: "", numero_affaire: "", bon_commande: "", objet: "Pose de bornes de recharge", date_emission: today(), date_echeance: plusJours(60), autoliquidation: true, validation_requise: true, proposition_autorisee: true, notes: "" });
  const [delai, setDelai] = useState(60);
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const total = lines.reduce((sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix) || 0), 0);
  const echeance = (date: string, jours: number, fm = finMois) => (fm ? finDeMois(addDays(date, jours)) : addDays(date, jours));
  const setDateEmission = (value: string) => setForm((f) => ({ ...f, date_emission: value, date_echeance: echeance(value, delai) }));
  const setDelaiJours = (value: number) => { setDelai(value); setForm((f) => ({ ...f, date_echeance: echeance(f.date_emission, value) })); };

  const appliquerDonneur = (id: string) => {
    const d = (donneurs.data ?? []).find((x: any) => x.id === id);
    if (!d) return;
    setDonneurId(id);
    setMarcheIcr(null); setCatalogue("");
    const jours = Number(d.delai_paiement_jours) || 60;
    const k = cleBordereau(d.nom) ?? cleBordereau(d.raison_sociale); const fm = /fin de mois/i.test(d.notes ?? "");
    setCle(k); setFinMois(fm);
    setDelai(jours);
    if (k === "ensio") choisirSemaine(semaineDu);
    setForm((f) => ({
      ...f,
      client_nom: d.raison_sociale || d.nom,
      client_email: d.charge_affaires_email || "",
      client_telephone: d.charge_affaires_telephone || "",
      client_adresse: d.adresse || "",
      client_cp_ville: d.cp_ville || "",
      autoliquidation: k === "icr" ? false : Boolean(d.autoliquidation),
      date_echeance: echeance(f.date_emission, jours, fm),
      ...(k === "ensio" ? { validation_requise: true } : {}),
    }));
  };

  const { rdv: rdvSel } = Route.useSearch();
  const aAttacher = useQuery({ queryKey: ["ensio-a-attacher"], queryFn: () => chantiersFn({ data: { motcle: "ensio" } }) });
  const termines = (aAttacher.data ?? []) as any[];
  /** Tous les chantiers terminés pas encore attachés, pour choisir le chantier de chaque ligne. */
  const aRelier = useQuery({ queryKey: ["chantiers-a-relier"], queryFn: () => chantiersFn({ data: { tous: true } }) });
  const chantiersLignes = useMemo(() => optionsChantiers((aRelier.data ?? []) as any[]), [aRelier.data]);
  const [coches, setCoches] = useState<string[]>([]);
  const formRef = useRef<HTMLElement | null>(null); const dejaFait = useRef<string | null>(null);
  /** Un clic : ENSIO prérempli, semaine choisie, une ligne par chantier avec l’adresse. */
  async function preparer(ids: string[]) {
    setError(null);
    try {
      const rows = await chantiersFn({ data: { ids } });
      const k = bordereauDesChantiers(rows);
      if (!k) { setError("Choisissez des chantiers d’un même donneur d’ordre connu. Aucun prix n’a été appliqué."); setOpen(true); return; }
      const d = (donneurs.data ?? []).find(x => (cleBordereau(x.nom) ?? cleBordereau(x.raison_sociale)) === k);
      if (!d) { setError("Créez d’abord la fiche du donneur d’ordre de ce chantier."); setOpen(true); return; }
      appliquerDonneur(d.id);
      setOpen(true);
      setForm(f => ({ ...f, numero_ticket: rows.length === 1 ? String(rows[0]?.client_nom ?? "Chantier") : f.numero_ticket, objet: `Travaux ${labelBordereau(k)}` }));
      setLines(rows.flatMap(r => lignesChantier(r, k)));
      setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) { setError(e instanceof Error ? e.message : "Préparation impossible."); setOpen(true); }
  }
  useEffect(() => {
    if (!rdvSel || dejaFait.current === rdvSel || !donneurs.data || !bordereau.data) return;
    dejaFait.current = rdvSel; void preparer(rdvSel.split(",").filter(Boolean));
  }, [rdvSel, donneurs.data, bordereau.data]);
  /** Chantiers terminés regroupés par semaine (vendredi). */
  const parSemaine = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const r of termines) { const { lundi } = semaine(String(estFini(r) ? (r.termine_at ?? r.date_debut) : r.date_debut).slice(0, 10)); m.set(lundi, [...(m.get(lundi) ?? []), r]); }
    return [...m.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  }, [termines]);
  const catalogueEnsio = useMemo(() => (bordereau.data ?? []).filter((l: any) => l.actif && l.donneur_ordre === "ensio"), [bordereau.data]);
  const catalogueOptions = useMemo(() => { const prix = prixDuClient((bordereau.data ?? []) as any[], cle ?? ""); return cle === "icr" ? prixIcrParMarche(prix, marcheIcr) : prix; }, [bordereau.data, cle, marcheIcr]);
  function choisirSemaine(date: string) {
    setSemaineDu(date);
    const { lundi, dimanche } = semaine(date);
    const n = numSemaine(date);
    const fr = (x: string) => new Date(`${x}T12:00:00`).toLocaleDateString("fr-FR");
    setForm((f) => ({ ...f, numero_ticket: `S${String(n).padStart(2, "0")}-${lundi.slice(0, 4)}`, objet: `Attachement semaine ${n} — du ${fr(lundi)} au ${fr(dimanche)}` }));
  }
  /** Lignes d’un chantier : forfait, câble au-delà de 15 m, répartiteur coché au retour. */
  function lignesChantier(r: any, k: CleBordereau): Line[] {
    const prix = prixDuClient((bordereau.data ?? []) as any[], k);
    // ICR : pas de forfait automatique avant le choix explicite du BPU.
    const base = k === "icr" ? [] : prix;
    const forfait = (p?: string | null) => base.find((l: any) => l.reference === (/(11|22)/.test(p ?? "") ? "1.2" : "1.1"));
    const cable = (p?: string | null) => base.find((l: any) => l.reference === (/(11|22)/.test(p ?? "") ? REF_CABLE[k].tri : REF_CABLE[k].mono));
    const out: Line[] = [];
    const lieu = [r.client_nom, precisionReseauClient(r.reseau_client), r.adresse, r.cp_ville].filter(Boolean).join(" — ");
    const jour = new Date(r.date_debut).toLocaleDateString("fr-FR");
    const preArticles = normaliserArticlesRetour(r.retour_articles);
    if (preArticles.length > 0) {
      for (const a of preArticles) {
        out.push(newLine({
          libelle: a.libelle,
          rendezvous_id: r.id,
          description: `${jour} · ${lieu} — ${etatChantier(r)}`,
          quantite: String(a.quantite),
          prix: String(a.prix_unitaire),
          tes: Boolean(a.tes),
        }));
      }
    } else {
      const f = forfait(r.puissance_borne);
      out.push(newLine({ libelle: f ? f.libelle.split(" — ")[0] : "Installation borne", rendezvous_id: r.id, description: `${jour} · ${lieu} — ${etatChantier(r)}`, prix: k === "icr" ? "" : String(f ? Number(f.prix_unitaire) : Number(r.montant_ht) || 0) }));
    }
    // Planning = référence : on retient le plus grand métrage (planning ou réel) au-delà du forfait du chantier.
    const c = cable(r.puissance_borne);
    if (k === "ensio") {
      for (const s of supplementsEnsio(r, c?.libelle ?? "Câble supplémentaire")) out.push(newLine({ libelle: s.libelle, rendezvous_id: r.id, description: `${lieu} — au-delà des 15 m inclus`, quantite: String(s.quantite), prix: String(s.prix_unitaire), tes: s.tes }));
    } else {
      const inclusM = Number(r.metrage_inclus_m ?? 0) || METRES_INCLUS[k];
      const sup = Math.max(0, Math.max(Number(r.metrage_m ?? 0), Number(r.metrage_reel_m ?? 0)) - inclusM);
      if (sup > 0 && c) out.push(newLine({ libelle: c.libelle, rendezvous_id: r.id, description: `${lieu} — au-delà des ${inclusM} m inclus`, quantite: String(sup), prix: String(Number(c.prix_unitaire)), tes: true }));
    }
    const rep = r.retour_repartiteur ? base.find((l: any) => l.reference === "2.1") : null;
    if (rep) out.push(newLine({ libelle: rep.libelle, rendezvous_id: r.id, description: `${lieu} — répartiteur / tableau secondaire installé`, prix: String(Number(rep.prix_unitaire)), tes: true }));
      
    return out;
  }
  async function importerSemaine(ids?: string[], cleForce?: CleBordereau) {
    const { dimanche } = semaine(semaineDu);
    setImportEnCours(true); setError(null);
    try {
      const rows = await chantiersFn({ data: ids?.length ? { ids } : { au: dimanche, motcle: cleForce ?? cle ?? "ensio" } });
      if (!rows.length) { setError("Aucun chantier ENSIO à attacher (tous déjà attachés)."); return; }
      const k = cleForce ?? cle ?? "ensio";
      const nouvelles: Line[] = rows.flatMap((r: any) => lignesChantier(r, k));
      setLines((cur) => [...cur.filter((l) => l.libelle.trim() || Number(l.prix) > 0), ...nouvelles]);
    } catch (e) { setError(e instanceof Error ? e.message : "Import impossible."); } finally { setImportEnCours(false); }
  }
  const envoyerGroupe = useEnvoiConfirme(envoyerAttachementsGroupes, "Envoyer maintenant à ENSIO un seul email avec les attachements cochés (copie à Antoni et à vous) ?");
  const copieEquipe = useEnvoiConfirme(copieEquipeAttachements, "Vous envoyer la copie de cet attachement à contacts@irvetechnologie.fr (aucun envoi au client) ?");
  const [copieEnCours, setCopieEnCours] = useState<string | null>(null);
  async function envoyerCopie(id: string) {
    setCopieEnCours(id); setError(null);
    try { const r = await copieEquipe({ data: { ids: [id] } }); setLotInfo(r.sent ? "Copie envoyée à contacts@irvetechnologie.fr." : "La copie n'est pas partie."); }
    catch (e) { setError(e instanceof Error ? e.message : "Copie impossible."); }
    finally { setCopieEnCours(null); }
  }
  const [lot, setLot] = useState<string | null>(null); const [lotInfo, setLotInfo] = useState<string | null>(null);
  /** Préparation de la semaine : une feuille par client, modifiable, gardée sur l’appareil pour ne rien perdre. */
  type Prep = { lundi: string; groupes: { r: any; lines: Line[] }[] };
  const PREP_KEY = "irve-prep-attachements";
  const [prep, setPrepState] = useState<Prep | null>(null);
  useEffect(() => { try { const s = localStorage.getItem(PREP_KEY); if (s) setPrepState(JSON.parse(s)); } catch { /* rien */ } }, []);
  const setPrep = (p: Prep | null) => { setPrepState(p); try { if (p) localStorage.setItem(PREP_KEY, JSON.stringify(p)); else localStorage.removeItem(PREP_KEY); } catch { /* rien */ } };
  const prepRef = useRef<HTMLElement | null>(null);
  async function preparerSemaine(lundi: string, ids: string[]) {
    setLot(lundi); setError(null); setLotInfo(null);
    try {
      const rows = await chantiersFn({ data: { ids } });
      const groupes = (rows as any[]).map((r) => ({ r, lines: lignesChantier(r, "ensio") })).filter((g) => g.lines.length);
      if (!groupes.length) { setError("Aucun chantier à préparer."); return; }
      setPrep({ lundi, groupes });
      setTimeout(() => prepRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) { setError(e instanceof Error ? e.message : "Préparation impossible."); } finally { setLot(null); }
  }
  /** Validation : un attachement brouillon par client, rien n’est envoyé. */
  async function creerBrouillons() {
    if (!prep) return;
    const d = (donneurs.data as any[] | undefined)?.find((x) => /ensio/i.test(x.nom));
    if (!d) { setError("Fiche ENSIO introuvable dans les donneurs d’ordre."); return; }
    setLot("brouillons"); setError(null);
    try {
      const { lundi } = prep; const n = numSemaine(lundi); const { dimanche } = semaine(lundi);
      const fr = (x: string) => new Date(`${x}T12:00:00`).toLocaleDateString("fr-FR");
      const jours = Number(d.delai_paiement_jours) || 45; const fm = /fin de mois/i.test(d.notes ?? "");
      const emission = today(); const ech = fm ? finDeMois(addDays(emission, jours)) : addDays(emission, jours);
      const restants: Prep["groupes"] = []; let nb = 0;
      for (const g of prep.groupes) {
        const items = g.lines.filter((l) => l.libelle.trim() && Number(l.quantite) > 0);
        if (!items.length) continue;
        try {
          const donnees = { client_nom: d.raison_sociale || d.nom, client_email: d.charge_affaires_email || null, client_telephone: d.charge_affaires_telephone || null, client_adresse: d.adresse || null, client_cp_ville: d.cp_ville || null, numero_ticket: `S${String(n).padStart(2, "0")}-${lundi.slice(0, 4)}`, numero_affaire: null, bon_commande: null, objet: `Semaine ${n} (${fr(lundi)} au ${fr(dimanche)}) — ${g.r.client_nom}`, date_emission: emission, date_echeance: ech, autoliquidation: Boolean(d.autoliquidation), validation_requise: true, proposition_autorisee: true, notes: null, rendezvous_id: g.r.id, items: items.map((l) => ({ rendezvous_id: l.rendezvous_id ?? g.r.id, libelle: l.libelle, description: l.description || null, quantite: Number(l.quantite), prix_unitaire: Number(l.prix), tes: Boolean(l.tes) })) };
          let r = await createFn({ data: donnees });
          if (!r.id && r.doublons.length) {
            if (!window.confirm(messageDoublon(g.r.client_nom || "ce chantier", r.doublons))) { restants.push(g); continue; }
            r = await createFn({ data: { ...donnees, confirmer_doublon: true } });
          }
          if (!r.id) { restants.push(g); continue; }
          nb++;
        } catch { restants.push(g); }
      }
      // Jamais d'annulation automatique : les anciens attachements restent modifiables, on n'écrase rien.
      setPrep(restants.length ? { lundi, groupes: restants } : null);
      void qc.invalidateQueries({ queryKey: ["attachements"] }); void qc.invalidateQueries({ queryKey: ["ensio-a-attacher"] }); void qc.invalidateQueries({ queryKey: ["attachements-doublons"] });
      setLotInfo(`${nb} attachement(s) en brouillon. Rien n’a été envoyé : cochez-les plus bas puis « Valider et envoyer ».${restants.length ? ` ${restants.length} n’ont pas pu être créés, ils restent à l’écran.` : ""}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Création impossible."); } finally { setLot(null); }
  }
  const brouillons = useMemo(() => (list.data ?? []).filter((a: any) => (a.statut || "brouillon") === "brouillon" && !a.sent_at), [list.data]);
  const [brCoches, setBrCoches] = useState<string[]>([]);
  async function envoyerBrouillons(ids: string[]) {
    if (!ids.length) return;
    setLot("envoi"); setError(null);
    try { const r = await envoyerGroupe({ data: { ids } }); setLotInfo(r.sent ? `${ids.length} attachement(s) validé(s) et envoyé(s) à ENSIO en un seul email.` : "L’email n’est pas parti."); setBrCoches([]); void qc.invalidateQueries({ queryKey: ["attachements"] }); }
    catch (e) { setError(e instanceof Error ? e.message : "Envoi impossible."); } finally { setLot(null); }
  }
  const ajouterDepuisCatalogue = (id: string) => {
    const ligne = catalogueOptions.find((l: any) => l.id === id);
    if (!ligne) return;
    setLines((current) => {
      const aCompleter = cle === "icr" ? current.find(l => l.rendezvous_id && l.libelle === "Installation borne" && !l.prix.trim()) : null;
      if (aCompleter) return current.map(l => l.key === aCompleter.key ? { ...l, libelle: ligne.libelle, prix: String(Number(ligne.prix_unitaire)) } : l);
      const next = [...current.filter((l) => l.libelle.trim() || Number(l.prix) > 0), newLine({ libelle: ligne.libelle, rendezvous_id: [...current].reverse().find((l) => l.rendezvous_id)?.rendezvous_id ?? null, description: `${ligne.section ?? ligne.categorie} — unité ${ligne.unite}`, prix: String(Number(ligne.prix_unitaire)) })];
      return next.length ? next : [newLine()];
    });
    setCatalogue("");
  };

  const create = useMutation({ mutationFn: (confirmer: boolean) => createFn({ data: { ...form, confirmer_doublon: confirmer, client_email: form.client_email || null, client_telephone: form.client_telephone || null, client_adresse: form.client_adresse || null, client_cp_ville: form.client_cp_ville || null, numero_affaire: form.numero_affaire || null, bon_commande: form.bon_commande || null, notes: form.notes || null, rendezvous_id: null, items: lines.map((l) => ({ rendezvous_id: l.rendezvous_id ?? null, libelle: l.libelle, description: l.description || null, quantite: Number(l.quantite), prix_unitaire: Number(l.prix), tes: Boolean(l.tes) })) } }), onSuccess: (r) => { if (!r.id) { if (r.doublons.length && window.confirm(messageDoublon("cet attachement", r.doublons))) create.mutate(true); return; } void qc.invalidateQueries({ queryKey: ["attachements"] }); void qc.invalidateQueries({ queryKey: ["attachements-doublons"] }); void qc.invalidateQueries({ queryKey: ["ensio-a-attacher"] }); void qc.invalidateQueries({ queryKey: ["chantiers-a-relier"] }); navigate({ to: "/attachements/$id", params: { id: r.id } }); }, onError: (e) => setError(e instanceof Error ? e.message : "Création impossible.") });
  const rows = useMemo(() => (list.data ?? []).filter((a) => vue === "tous" || (vue === "archives" ? estAttachementCloture(a) : !estAttachementCloture(a))).filter((a) => filtreEnvoi === "tous" || etatEnvoi(a) === filtreEnvoi).filter((a) => dateDansPeriode(a.date_emission, periodeRecherche(choixPeriode)) && correspondTexte(search, [a.numero, a.client_nom, a.objet, a.numero_ticket, a.numero_affaire, a.bon_commande, a.attachement_initial_numero, (a as any).recherche])), [list.data, search, vue, choixPeriode, filtreEnvoi]);
  /** Bordereau adapté au client de l'attachement (un bordereau par client), pour la fenêtre de document TS. */
  const cataloguePour = (a: any) => prixDuClient((bordereau.data ?? []) as any[], String(a.client_nom ?? ""));
  /** Chantier porté par l'attachement, proposé dans la fenêtre de document TS. */
  const chantiersPour = (a: any): Map<string, string> => { const m = new Map<string, string>(); if (a.rendezvous_id) m.set(a.rendezvous_id, a.objet || "Chantier de l’attachement"); return m; };
  /** Un document TS se crée depuis un attachement initial ni annulé ni déjà TS. */
  const peutCreerTs = (a: any) => !a.attachement_initial_id && a.statut !== "annule";

  // Suivi mensuel : pipeline de l'attachement, du brouillon à la facture.
  const [moisSuivi, setMoisSuivi] = useState(() => new Date().toISOString().slice(0, 7));
  const moisDispos = useMemo(() => {
    const s = new Set<string>((list.data ?? []).map((a) => String(a.date_emission).slice(0, 7)));
    s.add(new Date().toISOString().slice(0, 7));
    return [...s].sort().reverse();
  }, [list.data]);
  const suiviMois = useMemo(() => {
    const duMois = (list.data ?? []).filter((a) => String(a.date_emission).slice(0, 7) === moisSuivi && a.statut !== "annule");
    const etapes = [
      { cle: "realise", label: "Réalisés (brouillons)", test: (a: any) => (a.statut || "brouillon") === "brouillon" && !a.sent_at },
      { cle: "attente", label: "En attente de validation", test: (a: any) => Boolean(a.sent_at) && !estAttachementCloture(a) && !["accepte", "refuse"].includes(a.statut) },
      { cle: "valide", label: "Validés par le client", test: (a: any) => a.statut === "accepte" && !estAttachementCloture(a) },
      { cle: "facture", label: "Facturés · Clôturés", test: (a: any) => estAttachementCloture(a) },
    ];
    return etapes.map((e) => { const sel = duMois.filter(e.test); return { ...e, nb: sel.length, ht: sel.reduce((s, a) => s + (Number(a.total_ht) || 0), 0) }; });
  }, [list.data, moisSuivi]);

  const totaux = useMemo(() => {
    const parStatut = new Map<string, { nb: number; ht: number; tva: number; ttc: number }>();
    for (const a of list.data ?? []) {
      const s = estAttachementCloture(a) ? "facture" : a.statut || "brouillon";
      const cur = parStatut.get(s) ?? { nb: 0, ht: 0, tva: 0, ttc: 0 };
      cur.nb += 1; cur.ht += Number(a.total_ht) || 0; cur.tva += Number(a.total_tva) || 0; cur.ttc += Number(a.total_ttc) || 0;
      parStatut.set(s, cur);
    }
    const ordre = ["brouillon", "envoye", "propose", "accepte", "refuse", "facture", "annule"];
    const lignes = [...parStatut.entries()].sort((a, b) => ordre.indexOf(a[0]) - ordre.indexOf(b[0]));
    const global = lignes.reduce((acc, [, v]) => ({ nb: acc.nb + v.nb, ht: acc.ht + v.ht, tva: acc.tva + v.tva, ttc: acc.ttc + v.ttc }), { nb: 0, ht: 0, tva: 0, ttc: 0 });
    return { lignes, global };
  }, [list.data]);

  /** Montant total par client (destinataire de l'attachement), hors annulés. */
  const parClient = useMemo(() => {
    const m = new Map<string, { nb: number; ht: number; ttc: number; facNb: number; facHt: number; facTtc: number; fait: number; aFaire: number; sans: number; chs: Map<string, ChantierLigne>; sansAtt: SansChantierLigne[] }>();
    for (const a of list.data ?? []) {
      if (a.statut === "annule") continue;
      const k = String(a.client_nom || "Client non renseigné").trim();
      const cur = m.get(k) ?? { nb: 0, ht: 0, ttc: 0, facNb: 0, facHt: 0, facTtc: 0, fait: 0, aFaire: 0, sans: 0, chs: new Map<string, ChantierLigne>(), sansAtt: [] as SansChantierLigne[] };
      cur.fait += Number(a.ht_fait) || 0; cur.aFaire += Number(a.ht_a_faire) || 0; cur.sans += Number(a.ht_sans_chantier) || 0;
      const sansHt = Number(a.ht_sans_chantier) || 0;
      if (sansHt > 0) cur.sansAtt.push({ id: a.id, numero: a.numero, objet: a.objet ?? null, emis: a.date_emission ? new Date(String(a.date_emission).slice(0, 10)).toLocaleDateString("fr-FR") : "", statut: a.statut ?? "brouillon", ht: sansHt, lignes: (a.lignes_sans ?? []) as { libelle: string; montant: number }[] });
      for (const c of (a.chantiers ?? []) as ChantierLigne[]) {
        const x = cur.chs.get(c.id) ?? { ...c, montant_ht: 0 };
        x.montant_ht = Math.round((x.montant_ht + (Number(c.montant_ht) || 0)) * 100) / 100;
        cur.chs.set(c.id, x);
      }
      cur.nb += 1; cur.ht += Number(a.total_ht) || 0; cur.ttc += Number(a.total_ttc) || 0;
      if (estAttachementCloture(a)) { cur.facNb += 1; cur.facHt += Number(a.total_ht) || 0; cur.facTtc += Number(a.total_ttc) || 0; }
      m.set(k, cur);
    }
    return [...m.entries()].sort((x, y) => y[1].ht - x[1].ht);
  }, [list.data]);

  const clientDetail = parClient.find(([n]) => n === clientOuvert)?.[1];
  const [plis, setPlis] = useState<Record<string, boolean>>({ proposes: false, totaux: false, parClient: false });
  const basculerPli = (k: string) => setPlis((p) => ({ ...p, [k]: !p[k] }));
  const Chevron = ({ k }: { k: string }) => (plis[k] ? <ChevronDown className="h-5 w-5 shrink-0 text-primary" /> : <ChevronRight className="h-5 w-5 shrink-0 text-primary" />);
  const [groupesFermes, setGroupesFermes] = useState<string[]>([]);
  const groupesRows = useMemo(() => {
    const m = new Map<string, typeof rows>();
    for (const a of rows) { const k = a.client_nom || "Sans donneur d’ordre"; m.set(k, [...(m.get(k) ?? []), a]); }
    return [...m.entries()].sort((x, y) => y[1].length - x[1].length);
  }, [rows]);
  const marquerEnvoyesFn = useServerFn(marquerAttachementsEnvoyes);
  async function marquerDejaEnvoyes() {
    if (!brCoches.length || !window.confirm(`Marquer ${brCoches.length} attachement(s) comme déjà envoyés au client ? Aucun email ne partira.`)) return;
    try { const r = await marquerEnvoyesFn({ data: { ids: brCoches } }); toast.success(`${r.nb} attachement(s) marqué(s) envoyés`); setBrCoches([]); await qc.invalidateQueries({ queryKey: ["attachements"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Impossible de marquer comme envoyé."); }
  }

  return <ProShell><div className="space-y-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase text-primary">Travaux · ICR / ENSIO / Axians</p><h1 className="mt-2 text-3xl font-semibold">Attachements travaux</h1><p className="mt-1 text-sm text-muted-foreground">Valorisez les travaux au bordereau, envoyez-les au chargé d’affaires et transformez-les en facture.</p></div><div className="flex flex-wrap gap-2"><Button asChild className="font-bold"><Link to="/suivi" search={{ etape: 3 }}><CheckCircle2 /> Suivi chantiers (réception, factures)</Link></Button><Button variant="outline" asChild><Link to="/attachements/commandes"><FileText /> Bons de commande</Link></Button><Button variant="outline" asChild><Link to="/attachements/bordereau"><Euro /> Clients &amp; bordereau</Link></Button><Button onClick={() => { if (!open) { const ensio = donneurs.data?.find((d) => /ensio/i.test(d.nom)); if (ensio) appliquerDonneur(ensio.id); } setOpen((v) => !v); }}><Plus /> Nouvel attachement</Button></div></header>
  {termines.length > 0 && <section className="rounded-md border-2 border-primary/50 bg-card p-5 space-y-4">
    <button type="button" aria-expanded={!!plis.proposes} onClick={() => basculerPli("proposes")} className="flex w-full items-center gap-2 text-left"><Chevron k="proposes" /><h2 className="flex flex-1 items-center gap-2 text-lg font-semibold"><Sparkles className="h-5 w-5 text-primary" /> Attachements ENSIO proposés ({termines.filter(estFini).length} terminé{termines.filter(estFini).length > 1 ? "s" : ""} · {termines.filter((r) => !estFini(r)).length} planifié{termines.filter((r) => !estFini(r)).length > 1 ? "s" : ""})</h2><span className="text-xs text-primary">{plis.proposes ? "Replier" : "Déplier"}</span></button>{plis.proposes && <>
      <p className="text-sm text-muted-foreground">Chaque chantier ENSIO, terminé ou planifié, arrive ici, rangé par semaine. Chaque ligne précise « travaux terminés » ou « travaux planifiés ». Un clic prépare la feuille : une ligne par chantier avec l’adresse et le prix du bordereau. Vous ajoutez ensuite vos lignes en plus et les glissez où vous voulez.</p>
    {parSemaine.map(([lundi, rs]) => { const ven = addDays(lundi, 4); const ids = rs.map((r: any) => r.id); const sel = ids.filter((i: string) => coches.includes(i)); const aPreparer = sel.length ? sel : ids;
      return <div key={lundi} className="rounded-md border border-border">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={sel.length === ids.length} onChange={(e) => setCoches((c) => e.target.checked ? [...new Set([...c, ...ids])] : c.filter((x) => !ids.includes(x)))} />S{numSemaine(lundi)} — tout cocher <span className="font-normal text-muted-foreground">(vendredi {new Date(`${ven}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })})</span></label>
          <div className="flex flex-wrap gap-2"><Button size="sm" disabled={lot !== null} onClick={() => void preparerSemaine(lundi, aPreparer)}>{lot === lundi ? <Loader2 className="animate-spin" /> : <Sparkles />} Préparer les lignes ({aPreparer.length})</Button><Button size="sm" variant="outline" onClick={() => { choisirSemaine(lundi); void preparer(aPreparer); }}><ClipboardList /> Une seule feuille</Button></div>
        </div>
        <ul className="divide-y divide-border">{rs.map((r: any) => <li key={r.id} className="flex flex-wrap items-center gap-2 pr-3"><label className="flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-3 px-3 py-2 text-sm"><input type="checkbox" className="h-4 w-4" checked={coches.includes(r.id)} onChange={(e) => setCoches((c) => e.target.checked ? [...c, r.id] : c.filter((x) => x !== r.id))} /><span className="font-medium">{r.client_nom}</span><ReseauClientBadge nom={r.reseau_client} />{(r.anciens_attachements ?? []).length > 0 && <span className="rounded-full border border-amber-500/50 px-2 py-0.5 text-xs text-amber-600 dark:text-amber-400">À refaire · déjà dans {r.anciens_attachements.map((a: any) => a.numero).join(", ")}</span>}<span className="text-muted-foreground">{[r.adresse, r.cp_ville].filter(Boolean).join(", ")}</span><span className={`ml-auto rounded-full px-2 py-0.5 text-xs font-medium ${estFini(r) ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>{estFini(r) ? `Terminé · retour envoyé (${new Date(r.termine_at ?? r.date_debut).toLocaleDateString("fr-FR")})` : `Planifié le ${new Date(r.date_debut).toLocaleDateString("fr-FR")} · pas encore fait`}</span></label><RetourTravauxAttachement id={r.id} nom={r.client_nom || "Chantier"} /></li>)}</ul>
      </div>; })}
    {lotInfo && <p className="rounded-md bg-primary/10 px-3 py-2 text-sm font-medium text-primary">{lotInfo}</p>}
    {error && !open && <p className="text-sm text-destructive">{error}</p>}
    <p className="text-xs text-muted-foreground">Astuce : cochez la semaine (tout est sélectionné), décochez ce qui ne doit pas partir, puis « Préparer les lignes ».</p></>}
  </section>}
  {prep && <section ref={prepRef} className="scroll-mt-4 rounded-md border-2 border-primary/50 bg-card p-5 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">S{numSemaine(prep.lundi)} — lignes à vérifier ({prep.groupes.length} client{prep.groupes.length > 1 ? "s" : ""})</h2><Button size="sm" variant="outline" onClick={() => { if (confirm("Abandonner cette préparation ?")) setPrep(null); }}>Abandonner</Button></div>
    <p className="text-sm text-muted-foreground">Ajoutez les prestations en plus (tableau secondaire, câble…) sous chaque client. Tout est gardé sur cet appareil tant que vous n’avez pas validé.</p>
    {prep.groupes.map((g, gi) => <div key={g.r.id} className="rounded-md border border-border p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{g.r.client_nom}</strong><ReseauClientBadge nom={g.r.reseau_client} /><span className="text-muted-foreground">{[g.r.adresse, g.r.cp_ville].filter(Boolean).join(", ")}</span><span className="ml-auto font-mono">{euro(g.lines.reduce((s, l) => s + (Number(l.quantite) || 0) * (Number(l.prix) || 0), 0))} HT</span></div>
      <LignesAttachement lines={g.lines} catalogue={catalogueEnsio} setLines={(up: any) => setPrep({ ...prep, groupes: prep.groupes.map((x, i) => i === gi ? { ...x, lines: typeof up === "function" ? up(x.lines) : up } : x) })} />
    </div>)}
    <div className="flex flex-wrap items-center justify-between gap-2"><strong>Total semaine : {euro(prep.groupes.reduce((s, g) => s + g.lines.reduce((t, l) => t + (Number(l.quantite) || 0) * (Number(l.prix) || 0), 0), 0))} HT</strong><Button disabled={lot !== null} onClick={() => void creerBrouillons()}>{lot === "brouillons" && <Loader2 className="animate-spin" />} Valider → mettre en brouillon</Button></div>
    {error && <p className="text-sm text-destructive">{error}</p>}
  </section>}
  {brouillons.length > 0 && <section className="rounded-md border border-border bg-card p-5 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-lg font-semibold">Pas encore envoyés au client ({brouillons.length}) · <span className="text-dashboard-green">{euro(brouillons.reduce((t: number, a: any) => t + Number(a.total_ht ?? 0), 0))} HT</span></h2><p className="text-xs text-muted-foreground">Parcours : <strong>1 Pas encore envoyé</strong> → 2 Envoyé, en attente de validation → 3 Validé par le client → 4 Facturé</p></div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={brCoches.length === brouillons.length} onChange={(e) => setBrCoches(e.target.checked ? brouillons.map((a: any) => a.id) : [])} />Tout cocher</label></div>
    <ul className="divide-y divide-border rounded-md border border-border">{brouillons.map((a: any) => <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={brCoches.includes(a.id)} onChange={(e) => setBrCoches((c) => e.target.checked ? [...c, a.id] : c.filter((x) => x !== a.id))} /><Link to="/attachements/$id" params={{ id: a.id }} className="min-w-0 underline-offset-2 hover:underline"><strong className="block text-lg font-extrabold">{nomsAttachement(a)}</strong><span className="block text-xs text-muted-foreground">{a.numero} · {a.client_nom} · {((a.chantiers ?? []) as any[]).map((c) => c.cp_ville).filter(Boolean).join(", ")}</span></Link><span className="rounded-full border border-destructive/50 bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">Pas encore envoyé</span><strong className="ml-auto text-xl font-extrabold text-dashboard-green">{euro(Number(a.total_ht))} <span className="text-xs font-normal text-muted-foreground">HT</span></strong><SupprimerAttachement a={a} /></li>)}</ul>
    <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm text-muted-foreground">Cochez puis « Envoyer au client » : un seul email part, l’attachement passe à « Envoyé, en attente de validation ». Déjà envoyé par votre messagerie ? Cochez puis « Déjà envoyé ». Touchez un nom pour corriger l’attachement.</span><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!brCoches.length || lot !== null} onClick={() => void marquerDejaEnvoyes()}>Déjà envoyé, sans email ({brCoches.length})</Button><Button disabled={!brCoches.length || lot !== null} onClick={() => void envoyerBrouillons(brCoches)}>{lot === "envoi" && <Loader2 className="animate-spin" />} Envoyer au client ({brCoches.length})</Button></div></div>
  </section>}
  {open && <section ref={formRef} className="scroll-mt-4 rounded-md border border-border bg-card p-5 space-y-5">
    <label className="block text-xs text-muted-foreground">Client / donneur d’ordre enregistré
      <select className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={donneurId} onChange={(e) => appliquerDonneur(e.target.value)}>
        <option value="">Choisir le client / donneur d’ordre</option>
        {(donneurs.data ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.nom}{d.charge_affaires_nom ? ` — ${d.charge_affaires_nom}` : ""}</option>)}
      </select>
    </label>
    <Button variant="outline" size="sm" asChild><Link to="/attachements/bordereau"><Plus /> Ajouter un client</Link></Button>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Field label="Société destinataire *" value={form.client_nom} onChange={(v) => setForm({ ...form, client_nom: v })} /><Field label="E-mail du chargé d’affaires" type="email" value={form.client_email} onChange={(v) => setForm({ ...form, client_email: v })} /><Field label="Téléphone" value={form.client_telephone} onChange={(v) => setForm({ ...form, client_telephone: v })} /><Field label="Adresse" value={form.client_adresse} onChange={(v) => setForm({ ...form, client_adresse: v })} /><Field label="Code postal / ville" value={form.client_cp_ville} onChange={(v) => setForm({ ...form, client_cp_ville: v })} /><Field label="Numéro de ticket *" value={form.numero_ticket} onChange={(v) => setForm({ ...form, numero_ticket: v })} /><Field label="Numéro d’affaire" value={form.numero_affaire} onChange={(v) => setForm({ ...form, numero_affaire: v })} /><Field label="Bon de commande" value={form.bon_commande} onChange={(v) => setForm({ ...form, bon_commande: v })} /><Field label="Objet" value={form.objet} onChange={(v) => setForm({ ...form, objet: v })} /><Field label="Date de l’attachement" type="date" value={form.date_emission} onChange={setDateEmission} /><label className="text-xs text-muted-foreground">Délai de paiement (jours)<Input className="mt-1.5" type="number" min="0" max="365" value={String(delai)} onChange={(e) => setDelaiJours(Number(e.target.value) || 0)} /></label><Field label="Échéance (calculée)" type="date" value={form.date_echeance} onChange={(v) => { setForm({ ...form, date_echeance: v }); setDelai(diffDays(form.date_emission, v)); }} /></div>
    {cle === "ensio" && <div className="rounded-md border border-primary/40 bg-primary/5 p-3 space-y-2">
      <p className="text-sm font-semibold">Attachement de la semaine ENSIO</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-muted-foreground">Un jour de la semaine<Input className="mt-1.5" type="date" value={semaineDu} onChange={(e) => choisirSemaine(e.target.value)} /></label>
        <Button type="button" variant="outline" disabled={importEnCours} onClick={() => void importerSemaine()}>{importEnCours ? <Loader2 className="animate-spin" /> : <ClipboardList />} Regrouper les chantiers ENSIO à attacher</Button>
      </div>
      <p className="text-xs text-muted-foreground">Tous les chantiers ENSIO validés ou programmés jusqu’à cette semaine, pas encore attachés, sont regroupés. Chacun devient une ligne au prix du bordereau (+ câble au-delà de 15 m). Échéance : {delai} jours fin de mois.</p>
    </div>}
    <div className="flex flex-wrap gap-5">{cleBordereau(form.client_nom) === "icr" ? <p className="text-sm font-semibold text-primary">ICR : TVA à 20 %</p> : <Check label="Autoliquidation de TVA" checked={form.autoliquidation} onChange={(v) => setForm({ ...form, autoliquidation: v })} />}<Check label="Demander une validation en ligne" checked={form.validation_requise} onChange={(v) => setForm({ ...form, validation_requise: v })} /><Check label="Autoriser le client à proposer une valorisation" checked={form.proposition_autorisee !== false} onChange={(v) => setForm({ ...form, proposition_autorisee: v })} /></div>
    {cle === "icr" && <ChoixMarcheIcr value={marcheIcr} onChange={v => { setMarcheIcr(v); setCatalogue(""); }} />}
    <label className="block text-xs text-muted-foreground">Ajouter une prestation du bordereau {bordereau.isLoading ? "(chargement…)" : `(${catalogueOptions.length} prix)`}
      <select className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={catalogue} onChange={(e) => ajouterDepuisCatalogue(e.target.value)}>
        <option value="">{cle ? `Rechercher dans le bordereau ${labelBordereau(cle)}…` : "Ce client n’a pas de bordereau de prix"}</option>
        {catalogueOptions.map((l: any) => <option key={l.id} value={l.id}>{`${l.libelle} — ${euro(Number(l.prix_unitaire))} / ${l.unite}`}</option>)}
      </select>
    </label>
    <LignesAttachement lines={lines} setLines={setLines} catalogue={catalogueOptions} chantiers={cle ? optionsChantiers(((aRelier.data ?? []) as any[]).filter(r => cleBordereau(r.partenaire) === cle)) : chantiersLignes} />
    <Textarea placeholder="Notes (facultatif)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /><div className="flex items-center justify-between"><strong>Total HT : {euro(total)}</strong><Button disabled={create.isPending || (cle === "icr" && !marcheIcr) || !form.numero_ticket.trim() || !form.client_nom.trim() || lines.some((l) => !l.libelle.trim() || !l.prix.trim() || Number(l.quantite) <= 0)} onClick={() => create.mutate(false)}>{create.isPending && <Loader2 className="animate-spin" />} Créer l’attachement</Button></div>{error && <p className="text-sm text-destructive">{error}</p>}</section>}
  <section className="rounded-md border border-primary/40 bg-primary/5 p-4 text-sm space-y-2"><h2 className="font-semibold">Votre suivi par commande</h2><p>Avant la commande : créez vos attachements unitaires. À réception : cochez les documents concernés, puis « Regrouper en une commande ». Après confirmation, il reste un attachement à transformer en une seule facture.</p><p className="text-muted-foreground">Les commandes déjà facturées sont dans « Archives · Facturés / clôturés ». Les chantiers, leurs techniciens et les suppléments restent suivis séparément.</p></section>
  <DoublonsAttachements />
  <AttachementsPeriode attachements={list.data ?? []} />
  <div className="flex flex-wrap gap-2" role="group" aria-label="Classement des attachements">{(["actifs", "archives", "tous"] as const).map((v) => <Button key={v} variant={vue === v ? "default" : "outline"} aria-pressed={vue === v} onClick={() => setVue(v)}>{v === "actifs" ? "En cours" : v === "archives" ? "Archives · Facturés / clôturés" : "Tous"} ({(list.data ?? []).filter((a) => v === "tous" || (v === "archives" ? estAttachementCloture(a) : !estAttachementCloture(a))).length})</Button>)}</div>
  <div className="flex flex-wrap items-center gap-2" role="group" aria-label="État d’envoi"><span className="text-sm font-semibold">État d’envoi :</span>{(["tous", "a_envoyer", "envoye", "valide", "facture"] as const).map((k) => { const nb = (list.data ?? []).filter((a) => (vue === "tous" || (vue === "archives" ? estAttachementCloture(a) : !estAttachementCloture(a))) && (k === "tous" || etatEnvoi(a) === k)).length; return <Button key={k} size="sm" variant={filtreEnvoi === k ? "default" : "outline"} aria-pressed={filtreEnvoi === k} onClick={() => setFiltreEnvoi(k)}>{k === "tous" ? "Tous" : LIBELLE_ENVOI[k]} ({nb})</Button>; })}</div>
  <RechercheDocuments texte={search} onTexte={setSearch} choix={choixPeriode} onChoix={setChoixPeriode} placeholder="Rechercher un attachement : client, chantier, ticket, affaire ou commande…" resultat={`${rows.length} attachement${rows.length > 1 ? "s" : ""} · ${euro(rows.filter((a) => a.statut !== "annule").reduce((s, a) => s + (Number(a.total_ht) || 0), 0))} HT`} />
  {rows.some(selectionnable) && <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-md border-2 border-primary/40 bg-card p-3 text-sm shadow-sm"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="h-5 w-5" checked={rows.filter(selectionnable).length > 0 && rows.filter(selectionnable).every((a) => aFacturer.includes(a.id))} onChange={(e) => setAFacturer(e.target.checked ? rows.filter(selectionnable).map((a) => a.id) : [])} /> Tout cocher ({rows.filter(selectionnable).length})</label><span>{aFacturer.length} coché(s) · <strong className="font-mono">{euro(totalSel)} HT</strong></span><div className="ml-auto flex flex-wrap gap-2"><RegrouperAttachements selection={selection} onRegroupe={() => setAFacturer([])} /><Button size="sm" variant="outline" disabled={!aFacturerSel.length || !!factEnCours} onClick={() => void facturerSelection()}>{factEnCours ?? `Transformer en facture (${aFacturerSel.length})`}</Button></div><p className="basis-full text-xs text-muted-foreground">La réception des chantiers se fait dans « Suivi chantiers », une fois la commande reçue.</p></div>}
  <section className="overflow-hidden rounded-md border border-border bg-card divide-y divide-border">{list.isLoading ? <div className="p-6"><Loader2 className="animate-spin" /></div> : rows.length === 0 ? <p className="p-6 text-sm text-muted-foreground">{(list.data ?? []).length ? "Aucun attachement pour cette recherche." : "Aucun attachement de travaux."}</p> : groupesRows.map(([nom, rs]) => { const ferme = groupesFermes.includes(nom); return <Fragment key={nom}><button type="button" aria-expanded={!ferme} onClick={() => setGroupesFermes((g) => ferme ? g.filter((x) => x !== nom) : [...g, nom])} className="flex w-full items-center gap-2 bg-muted/40 px-4 py-3 text-left">{ferme ? <ChevronRight className="h-4 w-4 text-primary" /> : <ChevronDown className="h-4 w-4 text-primary" />}<strong>{nom}</strong><span className="rounded-full border border-border px-2 py-0.5 text-xs">{rs.length} attachement{rs.length > 1 ? "s" : ""}</span><span className="text-xs text-muted-foreground">{rs.filter((a: any) => (a.chantiers ?? []).length > 0 && (a.chantiers ?? []).every((c: any) => c.receptionne_at)).length} réceptionné(s)</span><strong className="ml-auto text-lg font-extrabold text-dashboard-green">{euro(rs.reduce((t, a) => t + Number(a.total_ht ?? 0), 0))} HT</strong></button>{!ferme && rs.map((a) => <Link key={a.id} to="/attachements/$id" params={{ id: a.id }} className="flex flex-wrap items-center gap-3 p-4 hover:bg-muted/40">{selectionnable(a) ? <span role="checkbox" tabIndex={0} aria-checked={aFacturer.includes(a.id)} aria-label={`Cocher ${a.numero}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAFacturer((c) => c.includes(a.id) ? c.filter((x) => x !== a.id) : [...c, a.id]); }} className={`flex h-5 w-5 items-center justify-center rounded border-2 text-xs font-bold ${aFacturer.includes(a.id) ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{aFacturer.includes(a.id) ? "✓" : ""}</span> : null}<ClipboardList className="h-4 w-4 text-primary" /><span className="min-w-0"><strong className="block text-lg font-extrabold">{nomsAttachement(a as any)}</strong><span className="block text-xs text-muted-foreground">{a.numero} · {a.client_nom} · Ticket {a.numero_ticket}</span></span>{a.bon_commande ? <span className="rounded-md border border-primary/40 bg-primary/10 px-3 py-1 text-sm font-semibold">Commande {a.bon_commande}{(a.chantiers ?? []).length > 1 ? ` · Regroupé · ${a.chantiers.length} chantiers` : ""}</span> : null}{a.viewed_at ? <span title={`Dernière consultation le ${new Date(a.last_viewed_at ?? a.viewed_at).toLocaleString("fr-FR")}`} className="rounded-full border border-primary/50 bg-primary/10 px-2 py-1 text-xs text-primary">Vu {new Date(a.viewed_at).toLocaleDateString("fr-FR")}{a.view_count > 1 ? ` · ${a.view_count}×` : ""}</span> : a.sent_at ? <span className="rounded-full border border-border px-2 py-1 text-xs text-muted-foreground">Non consulté</span> : null}<strong className="ml-auto text-xl font-extrabold text-dashboard-green">{euro(Number(a.total_ht))} <span className="text-xs font-normal text-muted-foreground">HT</span></strong>{Number((a as any).tes_nb) > 0 ? <span className="rounded-full border border-amber-500/60 bg-amber-500/15 px-2 py-1 text-xs font-medium text-amber-600 dark:text-amber-400" title="Travaux en supplément à faire valider">TES +{euro(Number((a as any).tes_ht))}</span> : null}<BadgeEnvoi a={a as any} /><BadgeReception chantiers={(a as any).chantiers ?? []} />{((a as any).chantiers ?? []).map((c: ChantierLigne) => <RetourTravauxAttachement key={c.id} id={c.id} nom={c.client_nom || "Chantier"} />)}{a.facture_id ? <LienFacture id={a.facture_id} numero={a.facture_numero ?? null} /> : a.statut !== "annule" ? <span className="rounded-full border border-destructive/50 bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive">Pas encore facturé</span> : null}<SuiviDepot a={a as any} /><SupprimerAttachement a={a} /><TelechargerAttachements ids={[a.id]} />{peutCreerTs(a) && <CreerAttachementTs id={a.id} numero={a.numero} chantiers={chantiersPour(a)} catalogue={cataloguePour(a)} lignesInitiales={(a as any).tes_lignes ?? []} label="Créer un TS" size="sm" variant="ghost" className="h-8 px-2 text-xs" />}{a.sent_at && <button type="button" disabled={copieEnCours === a.id} onClick={(e) => { e.preventDefault(); e.stopPropagation(); void envoyerCopie(a.id); }} className="rounded-full border border-primary/50 px-2 py-1 text-xs text-primary hover:bg-primary/10 disabled:opacity-50">{copieEnCours === a.id ? "…" : "M'envoyer la copie"}</button>}</Link>)}</Fragment>; })}</section></div></ProShell>;
}
/** Réutilise la suppression authentifiée existante sans toucher aux chantiers. */
function SupprimerAttachement({ a }: { a: { id: string; numero: string; facture_id?: string | null } }) {
  const supprimer = useServerFn(supprimerAttachement);
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => supprimer({ data: { id: a.id } }),
    onSuccess: async () => {
      toast.success(`Attachement ${a.numero} supprimé.`);
      await Promise.all(["attachements", "attachements-doublons", "ensio-a-attacher", "chantiers-a-relier", "bilan-reception"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Suppression impossible."),
  });
  if (a.facture_id) return null;
  return <Button type="button" size="sm" variant="destructive" aria-label={`Supprimer ${a.numero}`} disabled={mutation.isPending} onClick={(e) => {
    e.preventDefault(); e.stopPropagation();
    if (window.confirm(`Supprimer définitivement l’attachement ${a.numero} ?\nLes chantiers et leur historique sont conservés. Le lien partagé de cet attachement ne sera plus accessible.`)) mutation.mutate();
  }}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />} Supprimer</Button>;
}
/** État d'envoi lisible : pas envoyé (rouge), envoyé en attente (orange), validé (vert), facturé (vert plein). */
function BadgeEnvoi({ a }: { a: { statut?: string | null; sent_at?: string | null; accepted_at?: string | null; facture_id?: string | null } }) {
  const e = etatEnvoi(a);
  const cls: Record<EtatEnvoi, string> = { a_envoyer: "border-destructive/50 bg-destructive/10 text-destructive", envoye: "border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400", valide: "border-primary/50 bg-primary/10 text-primary", refuse: "border-destructive bg-destructive/15 text-destructive", facture: "border-primary bg-primary/15 text-primary", annule: "border-border text-muted-foreground" };
  const date = e === "envoye" && a.sent_at ? ` le ${new Date(a.sent_at).toLocaleDateString("fr-FR")}` : e === "valide" && a.accepted_at ? ` le ${new Date(a.accepted_at).toLocaleDateString("fr-FR")}` : "";
  return <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${cls[e]}`}>{LIBELLE_ENVOI[e]}{date}</span>;
}
/** Badge « Facture F-… » : ouvre la facture née de cet attachement. */
function LienFacture({ id, numero }: { id: string; numero: string | null }) {
  const navigate = useNavigate();
  return <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); navigate({ to: "/factures/$id", params: { id } }); }} title="Cet attachement a été transformé en facture — ouvrir la facture" className="rounded-full border border-primary/50 bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20">Facture {numero ?? ""}</button>;
}
function SuiviDepot({ a }: { a: { id: string; statut: string; depose_at?: string | null; envoye_facturation_at?: string | null; paye_at?: string | null } }) {
  const qc = useQueryClient(); const marquer = useServerFn(marquerSuiviFacturation); const [enCours, setEnCours] = useState(false);
  if (a.statut === "annule") return null;
  const cases: { champ: "depose_at" | "envoye_facturation_at" | "paye_at"; label: string }[] = [{ champ: "depose_at", label: "Déposé" }, { champ: "envoye_facturation_at", label: "Envoyé en facturation" }, { champ: "paye_at", label: "Payé" }];
  return <span className="flex flex-wrap gap-1" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>{cases.map((c) => { const fait = Boolean(a[c.champ]); return <button key={c.champ} type="button" disabled={enCours} title={fait ? `Coché le ${new Date(a[c.champ]!).toLocaleDateString("fr-FR")} — cliquer pour décocher` : "Cocher"} onClick={async () => { setEnCours(true); try { await marquer({ data: { ids: [a.id], champ: c.champ, valeur: !fait } }); await qc.invalidateQueries({ queryKey: ["attachements"] }); } finally { setEnCours(false); } }} className={`rounded-full border px-2 py-1 text-xs disabled:opacity-50 ${fait ? "border-primary bg-primary/15 font-semibold text-primary" : "border-dashed border-border text-muted-foreground hover:bg-muted"}`}>{fait ? "✓ " : "☐ "}{c.label}</button>; })}</span>;
}
function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) { return <label className="text-xs text-muted-foreground">{label}<Input className="mt-1.5" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />{label}</label>; }
/** Détail des chantiers derrière les montants d'un client (tableau « Montant total par client »). */
function DetailClient({ t }: { t: { chs: Map<string, ChantierLigne>; sans: number; sansAtt: SansChantierLigne[] } }) {
  const chs = [...t.chs.values()];
  const fait = chs.filter((c) => c.etat === "fait").sort((x, y) => y.montant_ht - x.montant_ht);
  const aFaire = chs.filter((c) => c.etat === "a_faire").sort((x, y) => y.montant_ht - x.montant_ht);
  const date = (v: string | null) => (v ? new Date(v).toLocaleDateString("fr-FR") : "date non renseignée");
  const qc = useQueryClient(); const receptionner = useServerFn(receptionnerChantiers); const [enCours, setEnCours] = useState<string | null>(null);
  const faitsNonRecus = fait.filter((c) => !c.receptionne_at).map((c) => c.id);
  const appliquer = async (ids: string[], oui: boolean, cle: string) => {
    if (!ids.length) return;
    if (!oui && !window.confirm("Retirer la réception de ce chantier ?")) return;
    setEnCours(cle);
    try { const r = await receptionner({ data: { ids, receptionne: oui } }); toast.success(oui ? `${r.nb} chantier(s) réceptionné(s)` : "Réception retirée"); await qc.invalidateQueries({ queryKey: ["attachements"] }); void qc.invalidateQueries({ queryKey: ["dashboard"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Réception impossible."); }
    finally { setEnCours(null); }
  };
  return <div className="space-y-3 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <p className="flex-1 text-xs text-muted-foreground">Un « chantier » = un rendez-vous d'intervention du Planning. Le nom ouvre le Planning ; le bouton « Réceptionner » valide le chantier sans quitter cette page.</p>
      <Button size="sm" disabled={!faitsNonRecus.length || !!enCours} onClick={() => void appliquer(faitsNonRecus, true, "tous")}>{enCours === "tous" ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Réceptionner tous les chantiers faits ({faitsNonRecus.length})</Button>
    </div>
    {[{ rs: fait, label: "Chantiers faits", cls: "text-primary" }, { rs: aFaire, label: "Chantiers à faire", cls: "text-destructive" }].map(({ rs, label, cls }) => rs.length > 0 && <div key={label}>
      <p className={`text-xs font-bold uppercase tracking-wide ${cls}`}>{label} · {rs.length} · {euro(rs.reduce((s, c) => s + c.montant_ht, 0))} HT</p>
      <ul className="mt-1 divide-y divide-border rounded-md border border-border bg-card">
        {rs.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 pr-3"><Link to="/planning" search={{ rdv: c.id }} className="grid min-w-0 flex-1 gap-1 px-3 py-2 text-sm hover:bg-muted/40">
          <span className="flex items-baseline justify-between gap-3">
            <strong className="min-w-0 break-words">{c.client_nom || "Chantier sans nom"}</strong>
            <span className="shrink-0 font-mono">{euro(c.montant_ht)} HT</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="min-w-0 break-words">{[c.adresse, c.cp_ville].filter(Boolean).join(", ") || "adresse non renseignée"}</span>
            {c.reseau_client ? <ReseauClientBadge nom={c.reseau_client} /> : null}
            <span>{c.etat === "fait" ? `terminé le ${date(c.termine_at ?? c.date_debut)}` : `prévu le ${date(c.date_debut)}`}</span>
          </span>
        </Link><RetourTravauxAttachement id={c.id} nom={c.client_nom || "Chantier"} />{c.receptionne_at
          ? <button type="button" disabled={!!enCours} onClick={() => void appliquer([c.id], false, c.id)} className="rounded-full border border-primary/50 bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">✓ Réceptionné le {date(c.receptionne_at)}</button>
          : c.etat === "fait" ? <Button size="sm" variant="outline" disabled={!!enCours} onClick={() => void appliquer([c.id], true, c.id)}>{enCours === c.id ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Réceptionner</Button> : null}</li>)}</ul>
    </div>)}
    {chs.length === 0 && <p className="text-sm text-muted-foreground">Aucun chantier du Planning n'est relié à ces attachements.</p>}
    {t.sansAtt.length > 0 && <div>
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Sans chantier · {t.sansAtt.length} · {euro(t.sansAtt.reduce((s, a) => s + a.ht, 0))} HT</p>
      <ul className="mt-1 divide-y divide-border rounded-md border border-border bg-card">
        {t.sansAtt.map((a) => <li key={a.id}><Link to="/attachements/$id" params={{ id: a.id }} className="grid gap-1 px-3 py-2 text-sm hover:bg-muted/40">
          <span className="flex items-baseline justify-between gap-3">
            <strong className="min-w-0 break-words">{a.numero}</strong>
            <span className="shrink-0 font-mono">{euro(a.ht)} HT</span>
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="min-w-0 break-words">{a.objet || "objet non renseigné"}</span>
            {a.emis ? <span>émis le {a.emis}</span> : null}
            <span>{statutAttachement({ statut: a.statut })}</span>
          </span>
          {a.lignes.filter((l) => l.montant > 0).length > 0 && <span className="min-w-0 break-words text-xs text-muted-foreground">{a.lignes.filter((l) => l.montant > 0).map((l) => `${l.libelle} · ${euro(l.montant)} HT`).join(" · ")}</span>}
        </Link></li>)}</ul>
      <p className="mt-1 text-xs text-muted-foreground">Ces lignes ne correspondent à aucun chantier du Planning : elles restent à rattacher à un rendez-vous, ou à assumer comme hors Planning.</p>
    </div>}
  </div>;
}

/** Avancement de la réception client des chantiers de l'attachement (ouvrir la fiche pour réceptionner). */
function BadgeReception({ chantiers }: { chantiers: { receptionne_at?: string | null }[] }) {
  if (!chantiers.length) return null;
  const recus = chantiers.filter((c) => c.receptionne_at).length;
  const tout = recus === chantiers.length;
  return <span title="Ouvrir l’attachement pour réceptionner ses chantiers" className={`rounded-full border px-2 py-1 text-xs font-medium ${tout ? "border-primary bg-primary/15 text-primary" : "border-amber-500/60 bg-amber-500/10 text-amber-600 dark:text-amber-400"}`}>{tout ? "✓ " : ""}Réceptionnés {recus}/{chantiers.length}</span>;
}
