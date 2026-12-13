/**
 * Sous-traitance : part gardée par l'entreprise sur une prestation confiée à un sous-traitant.
 * Règles sans accès serveur, utilisables dans le navigateur comme côté serveur.
 * Ces montants ne sont jamais transmis à un donneur d'ordre.
 */

/** 50 € retenus sur 300 € de prestation, soit un sixième. */
export const RETENUE_DEFAUT_PCT = 16.6667;

const centimes = (n: number) => Math.round(n * 100) / 100;

/** Retenue de l'entreprise et montant dû au sous-traitant pour une prestation HT. */
export function partSousTraitant(montantHt: number, retenuePct: number) {
  const montant = Number.isFinite(montantHt) && montantHt > 0 ? montantHt : 0;
  const taux = Number.isFinite(retenuePct) ? Math.min(90, Math.max(0, retenuePct)) : 0;
  const retenue = centimes((montant * taux) / 100);
  return { retenue, part: centimes(montant - retenue) };
}

/**
 * Montant à enregistrer pour le sous-traitant : celui saisi à la main s'il existe,
 * sinon la prestation moins la retenue ; rien tant que la prestation n'a pas de prix.
 */
export function montantSousTraitant(saisi: number | null | undefined, montantHt: number, retenuePct: number): number | null {
  if (saisi != null) return saisi;
  return montantHt > 0 ? partSousTraitant(montantHt, retenuePct).part : null;
}

export const libelleRetenue = (pct: number) => `${pct.toLocaleString("fr-FR", { maximumFractionDigits: 2 })} %`;

const compact = (v: string) => v.replace(/\s+/g, "").toUpperCase();

export function ibanValide(v: string) {
  return /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(compact(v));
}

export function bicValide(v: string) {
  return /^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(compact(v));
}

export const normaliserBanque = compact;

/** Clé de comparaison d'un nom d'intervenant : sans accents, espaces ni majuscules (même règle que la base). */
export const cleIntervenant = (nom: string) => nom.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

/** Liste saisie (virgules ou lignes) des personnes qui travaillent pour un sous-traitant, sans doublon. */
export function listeIntervenants(texte: string): string[] {
  const vus = new Set<string>();
  const noms: string[] = [];
  for (const brut of texte.split(/[,;\n]/)) {
    const nom = brut.trim().replace(/\s+/g, " ");
    const cle = cleIntervenant(nom);
    if (!cle || vus.has(cle)) continue;
    vus.add(cle);
    noms.push(nom);
  }
  return noms;
}

/** Un chantier confié à cette personne est rattaché au sous-traitant : nom entier uniquement, jamais un prénom partagé. */
export const intervenantReconnu = (nom: string | null | undefined, intervenants: string[]) =>
  Boolean(nom && cleIntervenant(nom) && intervenants.some((i) => cleIntervenant(i) === cleIntervenant(nom)));

/** Article saisi sur place, vu du sous-traitant : quantité et sa part, jamais le prix du donneur d'ordre. */
export type ArticleSousTraitant = { libelle: string; quantite: number; unite: string | null; part: number };

/** Part du sous-traitant sur chaque article saisi dans l'application technicien (retenue déduite). */
export function partsArticles(
  articles: { libelle: string; quantite: number; prix_unitaire: number; unite?: string }[],
  retenuePct: number,
): { articles: ArticleSousTraitant[]; total: number } {
  const lignes = articles.map((a) => ({
    libelle: a.libelle,
    quantite: a.quantite,
    unite: a.unite ?? null,
    part: partSousTraitant(a.quantite * a.prix_unitaire, retenuePct).part,
  }));
  return { articles: lignes, total: centimes(lignes.reduce((s, l) => s + l.part, 0)) };
}

/** Montant HT attaché par le bureau pour chaque chantier : somme de ses lignes d'attachement, suppléments compris. */
export function montantsAttaches(lignes: { rdvId: string | null; attId: string | null; montantHt: number }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of lignes) if (l.rdvId && l.attId) m.set(l.rdvId, centimes((m.get(l.rdvId) ?? 0) + l.montantHt));
  return m;
}

/**
 * Montant dû au sous-traitant pour un chantier, dans l'ordre : montant saisi par le bureau sur le chantier,
 * sinon sa part de l'attachement fait par le bureau, sinon sa part des articles saisis sur place.
 * Un écart avec la saisie sur place est signalé, jamais corrigé.
 */
export function rapprocherMontant(prevu: number | null | undefined, totalArticles: number | null, partAttachee: number | null = null) {
  const bureau = prevu != null && prevu > 0 ? centimes(prevu) : null;
  const attache = partAttachee != null && partAttachee > 0 ? centimes(partAttachee) : null;
  const saisi = totalArticles != null && totalArticles > 0 ? centimes(totalArticles) : null;
  const reference = bureau ?? attache;
  return {
    montant: reference ?? saisi,
    source: bureau != null ? ("bureau" as const) : attache != null ? ("attachement" as const) : saisi != null ? ("articles" as const) : null,
    ecart: reference != null && saisi != null && Math.abs(reference - saisi) > 0.01 ? centimes(saisi - reference) : 0,
  };
}
