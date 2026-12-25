/** Un bordereau de prix par client : jamais de prix d'un client proposé sur le chantier d'un autre. */
export type CleBordereau = "axians" | "ensio" | "icr";

export const BORDEREAUX: { cle: CleBordereau; label: string; categorie: string }[] = [
  { cle: "axians", label: "Axians (fibre)", categorie: "Travaux et génie civil" },
  { cle: "ensio", label: "ENSIO (bornes IRVE)", categorie: "Bornes IRVE — B2C" },
  { cle: "icr", label: "ICR (bornes IRVE)", categorie: "Maison individuelle" },
];

/** Bordereau du client nommé (donneur d'ordre du chantier ou société de l'attachement) ; null = aucun bordereau. */
export function cleBordereau(nom: string | null | undefined): CleBordereau | null {
  const n = nom ?? "";
  if (/axians|infratel/i.test(n)) return "axians";
  if (/\bicr\b/i.test(n)) return "icr";
  if (/ensio|\bnco\b/i.test(n)) return "ensio";
  return null;
}

export function labelBordereau(cle: CleBordereau | null): string {
  return BORDEREAUX.find((b) => b.cle === cle)?.label.split(" (")[0] ?? "";
}

/** Prix actifs du seul bordereau du client nommé. */
export function prixDuClient<T extends { actif?: boolean | null; donneur_ordre?: string | null }>(lignes: readonly T[], nom: string | null | undefined): T[] {
  const cle = cleBordereau(nom);
  return cle ? lignes.filter((l) => l.actif !== false && l.donneur_ordre === cle) : [];
}

/** Mètres de câble compris dans le forfait de pose de chaque client. */
export const METRES_INCLUS: Record<CleBordereau, number> = { axians: 15, ensio: 15, icr: 5 };
/** Références du câble supplémentaire (monophasé, triphasé) dans chaque bordereau. */
export const REF_CABLE: Record<CleBordereau, { mono: string; tri: string }> = {
  axians: { mono: "2.6", tri: "2.10" },
  ensio: { mono: "2.6", tri: "2.10" },
  icr: { mono: "2.2.1", tri: "2.2.2" },
};
