/**
 * Portail du sous-traitant : avancement, finances et pièces administratives.
 * Règles sans accès serveur, utilisables dans le navigateur comme côté serveur.
 * Seule la part du sous-traitant y figure ; jamais le prix facturé au donneur d'ordre.
 */
import { statutAffiche } from "./echec-chantier";

export const CATEGORIES_DOCUMENT = ["kbis", "assurance", "urssaf", "rib", "facture", "autre"] as const;
export type CategorieDocument = (typeof CATEGORIES_DOCUMENT)[number];

/** Pièces administratives attendues d'un sous-traitant (hors factures). */
export const PIECES_ADMINISTRATIVES: { cle: Exclude<CategorieDocument, "facture">; label: string; aide: string }[] = [
  { cle: "kbis", label: "Kbis", aide: "Extrait de moins de 3 mois" },
  { cle: "assurance", label: "Attestation d’assurance", aide: "Responsabilité civile et décennale" },
  { cle: "urssaf", label: "Attestation URSSAF", aide: "Attestation de vigilance" },
  { cle: "rib", label: "RIB", aide: "Pour le règlement de vos factures" },
  { cle: "autre", label: "Autre document", aide: "Qualification, carte BTP…" },
];

export const libelleCategorie = (c: string) =>
  c === "facture" ? "Facture" : (PIECES_ADMINISTRATIVES.find((p) => p.cle === c)?.label ?? "Document");

const EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp"];
export const TAILLE_MAX_DOCUMENT = 8 * 1024 * 1024;

export function documentRecevable(nom: string, taille: number) {
  const ext = nom.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSIONS.includes(ext) && taille > 0 && taille <= TAILLE_MAX_DOCUMENT;
}

export type ValiditePiece = "valide" | "bientot" | "expiree";

/** Une pièce sans date de fin reste valide ; elle est signalée 30 jours avant sa fin. */
export function validitePiece(expireLe: string | null | undefined, maintenant: number = Date.now()): ValiditePiece {
  if (!expireLe) return "valide";
  const jour = new Date(maintenant).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  if (expireLe < jour) return "expiree";
  const limite = new Date(maintenant + 30 * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  return expireLe <= limite ? "bientot" : "valide";
}

/** Pièces obligatoires manquantes ou expirées : la plus récente de chaque sorte fait foi. */
export function piecesManquantes(docs: { categorie: string; expire_le: string | null; created_at: string }[], maintenant: number = Date.now()) {
  return PIECES_ADMINISTRATIVES.filter((p) => p.cle !== "autre").filter((p) => {
    const dernier = docs.filter((d) => d.categorie === p.cle).sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    return !dernier || validitePiece(dernier.expire_le, maintenant) === "expiree";
  });
}

export type EtapeAvancement = "a_venir" | "en_cours" | "a_reprendre" | "termine";

export const ETAPES_AVANCEMENT: { cle: EtapeAvancement; label: string; teinte: string }[] = [
  { cle: "a_venir", label: "À venir", teinte: "bg-sky-500" },
  { cle: "en_cours", label: "En cours", teinte: "bg-amber-500" },
  { cle: "a_reprendre", label: "À reprendre", teinte: "bg-orange-500" },
  { cle: "termine", label: "Terminés", teinte: "bg-emerald-500" },
];

type ChantierSuivi = { statut?: string | null; date_debut?: string | null; demarre_at?: string | null; termine_at?: string | null; date_a_confirmer?: boolean | null; probleme?: boolean | null };

/** Où en est un chantier, tel que l'équipe le voit : mêmes états que le Planning, sans action de terrain. */
export function etapeAvancement(r: ChantierSuivi, maintenant: number = Date.now()): EtapeAvancement | null {
  const statut = statutAffiche(r, maintenant);
  if (statut === "annule") return null;
  if (r.termine_at || statut === "termine" || statut === "realise") return "termine";
  if (r.probleme || statut === "en_pause" || statut === "non_realise") return "a_reprendre";
  if (statut === "en_cours") return "en_cours";
  return "a_venir";
}

export type EtapeFinance = "a_facturer" | "facture" | "paye";

export const ETAPES_FINANCE: { cle: EtapeFinance; label: string; teinte: string }[] = [
  { cle: "a_facturer", label: "À facturer", teinte: "bg-amber-500" },
  { cle: "facture", label: "Facturés, en attente de règlement", teinte: "bg-sky-500" },
  { cle: "paye", label: "Payés", teinte: "bg-emerald-500" },
];

export type FactureDeposee = { id: string; numero: string | null; rendezvous_ids: string[]; paye_at: string | null };

/** Facture qui couvre ce chantier : une seule par chantier. */
export const factureDuChantier = <F extends FactureDeposee>(id: string, factures: F[]) =>
  factures.find((f) => f.rendezvous_ids.includes(id)) ?? null;

/** Un chantier n'entre en finances qu'une fois terminé ; il suit ensuite sa facture jusqu'au paiement. */
export function etapeFinance(r: ChantierSuivi & { id: string }, factures: FactureDeposee[], maintenant: number = Date.now()): EtapeFinance | null {
  if (etapeAvancement(r, maintenant) !== "termine") return null;
  const f = factureDuChantier(r.id, factures);
  return !f ? "a_facturer" : f.paye_at ? "paye" : "facture";
}

/** Chantiers qu'une nouvelle facture peut couvrir : les siens, terminés, pas encore facturés. */
export function chantiersFacturables<R extends ChantierSuivi & { id: string }>(chantiers: R[], factures: FactureDeposee[], maintenant: number = Date.now()) {
  return chantiers.filter((r) => etapeFinance(r, factures, maintenant) === "a_facturer");
}

export function totauxFinance(chantiers: (ChantierSuivi & { id: string; montant_sous_traitant_ht: number | null })[], factures: FactureDeposee[], maintenant: number = Date.now()) {
  const t: Record<EtapeFinance, { nb: number; montant: number }> = { a_facturer: { nb: 0, montant: 0 }, facture: { nb: 0, montant: 0 }, paye: { nb: 0, montant: 0 } };
  for (const r of chantiers) {
    const e = etapeFinance(r, factures, maintenant);
    if (!e) continue;
    t[e].nb += 1;
    t[e].montant = Math.round((t[e].montant + Number(r.montant_sous_traitant_ht ?? 0)) * 100) / 100;
  }
  return t;
}

/** Jalons du dossier chez le donneur d'ordre, montrés au sous-traitant sans montant ni numéro. */
export const JALONS_DOSSIER = [
  { cle: "attachement", label: "Attachement validé" },
  { cle: "envoye", label: "Envoyé" },
  { cle: "consulte", label: "Consulté par le donneur d’ordre" },
  { cle: "commande", label: "Commande reçue" },
  { cle: "receptionne", label: "Réceptionné" },
  { cle: "facturation", label: "Envoyé en facturation" },
] as const;
export type JalonDossier = (typeof JALONS_DOSSIER)[number]["cle"];
export type JalonsDossier = Record<JalonDossier, boolean>;

type LigneDossier = {
  attId: string | null; etape: number; envoyeLe: string | null; consulteLe: string | null; valideLe: string | null; vues: number;
  commande: string | null; receptionneLe: string | null; factureId: string | null; ts?: boolean;
};

/** Faits acquis pour un chantier, lus sur sa ligne de « Suivi chantiers » : chaque jalon est indépendant. */
export function jalonsDossier(l: LigneDossier | null | undefined): JalonsDossier {
  if (!l || !l.attId) return { attachement: false, envoye: false, consulte: false, commande: false, receptionne: false, facturation: false };
  const commande = Boolean(l.commande);
  const facturation = Boolean(l.factureId);
  const consulte = Boolean(l.consulteLe || l.valideLe || l.vues > 0);
  return {
    attachement: true,
    // Une consultation, une commande ou une facture prouvent que l'attachement est parti.
    envoye: Boolean(l.envoyeLe) || l.etape >= 3 || consulte || commande || facturation,
    consulte,
    commande,
    receptionne: Boolean(l.receptionneLe),
    facturation,
  };
}

/** Ligne de suivi qui représente le chantier : son attachement initial plutôt qu'un supplément. */
export function ligneDuChantier<L extends LigneDossier & { rdvId: string | null }>(id: string, lignes: L[]): L | null {
  const siennes = lignes.filter((l) => l.rdvId === id && l.attId);
  return siennes.find((l) => !l.ts) ?? siennes[0] ?? null;
}

/** Colonne unique d'un chantier terminé dans le suivi des attachements du sous-traitant. */
export type EtapeDossier = "preparation" | JalonDossier;

/** Une couleur fixe par étape, dans l'ordre du circuit de l'entreprise. */
export const ETAPES_DOSSIER: { cle: EtapeDossier; label: string; aide: string; teinte: string; bord: string }[] = [
  { cle: "preparation", label: "Attachement en préparation", aide: "Travaux terminés, le bureau prépare l’attachement.", teinte: "bg-slate-400", bord: "border-slate-400/60" },
  { cle: "attachement", label: "Attachement validé par IRVE", aide: "Prêt, il va partir chez le donneur d’ordre.", teinte: "bg-sky-500", bord: "border-sky-500/60" },
  { cle: "envoye", label: "Envoyé au donneur d’ordre", aide: "Il ne l’a pas encore ouvert.", teinte: "bg-indigo-500", bord: "border-indigo-500/60" },
  { cle: "consulte", label: "Consulté par le donneur d’ordre", aide: "Sa commande est attendue.", teinte: "bg-violet-500", bord: "border-violet-500/60" },
  { cle: "commande", label: "Commande reçue", aide: "Le donneur d’ordre a passé commande.", teinte: "bg-amber-500", bord: "border-amber-500/60" },
  { cle: "receptionne", label: "Réceptionné", aide: "Chantier réceptionné par le donneur d’ordre.", teinte: "bg-teal-500", bord: "border-teal-500/60" },
  { cle: "facturation", label: "Envoyé en facturation", aide: "Facturé au donneur d’ordre.", teinte: "bg-emerald-500", bord: "border-emerald-500/60" },
];

/** Étape la plus avancée réellement atteinte : le chantier n'occupe qu'une colonne et avance tout seul. */
export function etapeDossier(j: JalonsDossier): EtapeDossier {
  for (let i = JALONS_DOSSIER.length - 1; i >= 0; i--) if (j[JALONS_DOSSIER[i]!.cle]) return JALONS_DOSSIER[i]!.cle;
  return "preparation";
}
