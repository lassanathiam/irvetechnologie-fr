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
