import { describe, expect, it } from "bun:test";
import { coordonneesCanvas, dimensionsCanvas } from "./signature-canvas";

describe("signature-canvas", () => {
  it("aligne le trait sous le doigt sur téléphone haute densité (dpr = 3)", () => {
    const rect = { left: 16, top: 100, width: 358, height: 144 };
    const { width, height } = dimensionsCanvas(rect.width, rect.height, 3);

    const gauche = coordonneesCanvas(16, 172, rect, width, height);
    const milieu = coordonneesCanvas(16 + 179, 172, rect, width, height);
    const droite = coordonneesCanvas(16 + 358, 172, rect, width, height);

    expect(Math.round(gauche.x)).toBe(0);
    expect(Math.round(milieu.x)).toBe(Math.round(width / 2));
    expect(Math.round(droite.x)).toBe(width);
    expect(Math.round(milieu.y)).toBe(Math.round(height / 2));
  });

  it("reste aligné même si la largeur affichée diffère de la résolution interne", () => {
    const rect = { left: 20, top: 50, width: 360, height: 144 };
    const p = coordonneesCanvas(20 + 90, 50 + 72, rect, 600, 288);
    expect(Math.round(p.x)).toBe(150);
    expect(Math.round(p.y)).toBe(144);
  });
});