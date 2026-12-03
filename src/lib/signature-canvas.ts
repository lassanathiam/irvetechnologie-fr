/**
 * Calculs de coordonnées et de taille pour la zone de signature manuscrite.
 * Garantit que le trait suit exactement le doigt sur tous les écrans (dpr 1, 2, 3)
 * même si la largeur affichée change après le premier rendu.
 */

export type RectSimple = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Calcule la résolution interne du canvas en pixels physiques. */
export function dimensionsCanvas(rectWidth: number, rectHeight: number, dpr: number) {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr, 3) : 1;
  const width = Math.max(1, Math.round(Math.max(1, rectWidth) * ratio));
  const height = Math.max(1, Math.round(Math.max(1, rectHeight) * ratio));
  return { width, height, ratio };
}

/** Convertit un point écran (doigt/souris) en coordonnées exactes dans le canvas. */
export function coordonneesCanvas(
  clientX: number,
  clientY: number,
  rect: RectSimple,
  canvasWidth: number,
  canvasHeight: number,
) {
  const w = rect.width > 0 ? rect.width : 1;
  const h = rect.height > 0 ? rect.height : 1;
  const x = ((clientX - rect.left) / w) * canvasWidth;
  const y = ((clientY - rect.top) / h) * canvasHeight;
  return { x, y };
}