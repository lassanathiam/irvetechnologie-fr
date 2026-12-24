/**
 * Code postal saisi par un client.
 * Règle navigateur, sans dépendance serveur : une adresse complète collée dans
 * le champ (« 12 rue des Chênes, 44522 Mésanger ») doit rester utilisable,
 * on ne garde que le code postal.
 */

/** Extrait le code postal d'une saisie libre (adresse collée, ville après le code…). */
export function normaliserCodePostal(valeur: string | null | undefined): string {
  const brut = (valeur ?? "").replace(/\s+/g, " ").trim();
  if (!brut) return "";

  const codeFrancais = brut.match(/\b\d{5}\b/);
  if (codeFrancais) return codeFrancais[0];

  const premierMot = brut.split(/[\s,;]+/)[0] ?? "";
  return premierMot.slice(0, 20);
}
