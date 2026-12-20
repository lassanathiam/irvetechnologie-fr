/**
 * Passages d'un même chantier (navigateur et serveur) : 1er passage = chantier d'origine,
 * puis chaque retour est un chantier relié, soit à facturer (le problème ne vient pas de nous),
 * soit à notre charge (reprise non facturée). Lecture seule : ne modifie jamais la facturation.
 */
export const CHARGES_PASSAGE = ["a_facturer", "a_notre_charge"] as const;
export type ChargePassage = (typeof CHARGES_PASSAGE)[number];

export type PassageRdv = {
  id: string;
  passage_origine_id?: string | null;
  passage_charge?: string | null;
  date_debut: string;
  created_at?: string | null;
  statut?: string | null;
  termine_at?: string | null;
  statut_facturation?: string | null;
};

/** Chantier d'origine (1er passage) auquel un rendez-vous est rattaché. */
export const racinePassage = (r: Pick<PassageRdv, "id" | "passage_origine_id">) => r.passage_origine_id ?? r.id;

/** Tous les passages du chantier, dans l'ordre : l'origine d'abord, puis les retours par date. Les annulés ne comptent pas. */
export function passagesDuChantier<T extends PassageRdv>(r: Pick<PassageRdv, "id" | "passage_origine_id">, tous: T[]): T[] {
  const racine = racinePassage(r);
  const temps = (x: T) => new Date(x.date_debut).getTime() || 0;
  return tous
    .filter((x) => racinePassage(x) === racine && (x.statut !== "annule" || x.id === r.id))
    .sort((a, b) => Number(b.id === racine) - Number(a.id === racine) || temps(a) - temps(b) || String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")) || a.id.localeCompare(b.id));
}

/** Rang du passage (1 = chantier d'origine). */
export function numeroPassage(r: Pick<PassageRdv, "id" | "passage_origine_id">, tous: PassageRdv[]): number {
  if (!r.passage_origine_id) return 1;
  const i = passagesDuChantier(r, tous).findIndex((x) => x.id === r.id);
  return i < 1 ? 2 : i + 1;
}

export const libellePassage = (n: number) => (n <= 1 ? "1er passage" : `${n}e passage`);

/** Un retour à notre charge n'est jamais proposé à la facturation. */
export const passageANotreCharge = (r: { passage_charge?: string | null }) => r.passage_charge === "a_notre_charge";

/** Ce que l'équipe doit lire pour l'argent de ce passage. */
export function facturationPassage(r: Pick<PassageRdv, "passage_charge" | "statut_facturation">): { libelle: string; ton: "ok" | "attente" | "neutre" } {
  if (passageANotreCharge(r)) return { libelle: "Réintervention à notre charge · non facturée", ton: "neutre" };
  if (r.statut_facturation === "paye") return { libelle: "Payé", ton: "ok" };
  if (r.statut_facturation === "facture") return { libelle: "Facturé", ton: "ok" };
  return { libelle: "À facturer", ton: "attente" };
}

const PREFIXE = /^(?:TS\s*\/\s*)?(?:\d+e passage(?: à facturer)?|Réintervention à notre charge)\s*[—-]\s*/i;

/** Intitulé du nouveau passage, sans empiler les anciens préfixes. */
export function designationPassage(base: string | null | undefined, numero: number, charge: ChargePassage): string {
  const nu = (base ?? "").trim().replace(PREFIXE, "") || "Intervention";
  return (charge === "a_notre_charge" ? `Réintervention à notre charge — ${nu}` : `${libellePassage(numero)} à facturer — ${nu}`).slice(0, 200);
}
