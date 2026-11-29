/**
 * Outils purs pour l'ordre des chantiers programmés ensemble et l'affichage des tronçons GPS.
 */

/** Place un chantier choisi en première position (départ de la tournée). */
export function mettreEnPremier(ids: string[], id: string): string[] {
  if (!ids.includes(id)) return ids;
  return [id, ...ids.filter((x) => x !== id)];
}

/** Déplace un chantier d'un cran vers le haut (-1) ou vers le bas (+1). */
export function deplacerChantier(ids: string[], id: string, delta: -1 | 1): string[] {
  const idx = ids.indexOf(id);
  if (idx < 0) return ids;
  const cible = idx + delta;
  if (cible < 0 || cible >= ids.length) return ids;
  const next = [...ids];
  const [item] = next.splice(idx, 1);
  if (item === undefined) return ids;
  next.splice(cible, 0, item);
  return next;
}

/** Point milieu d'un tracé routier réel (pour poser l'étiquette de durée sur la ligne GPS). */
export function milieuTrace(coords: [number, number][]): [number, number] | null {
  if (coords.length < 2) return null;
  const mid = coords[Math.floor(coords.length / 2)];
  return mid ?? null;
}

/** Libellé court d'une durée en minutes (ex. "24 min" ou "1 h 12"). */
export function dureeCourte(min: number): string {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  const reste = m % 60;
  return h ? `${h} h${reste ? ` ${String(reste).padStart(2, "0")}` : ""}` : `${m} min`;
}

/** Étiquette affichée directement sur une ligne GPS (ex. "1 → 2 · 24 min · 18 km"). */
export function libelleTroncon(prefixe: string, minutes: number, km: number): string {
  const kmTexte = km >= 10 ? `${Math.round(km)} km` : `${Math.round(km * 10) / 10} km`;
  return `${prefixe} · ${dureeCourte(minutes)} · ${kmTexte}`;
}