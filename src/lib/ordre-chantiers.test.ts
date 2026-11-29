import { describe, expect, it } from "bun:test";
import {
  deplacerChantier,
  dureeCourte,
  libelleTroncon,
  mettreEnPremier,
  milieuTrace,
} from "./ordre-chantiers";

describe("ordre des chantiers programmés ensemble", () => {
  it("place le chantier choisi en premier sans perdre les autres", () => {
    expect(mettreEnPremier(["a", "b", "c"], "c")).toEqual(["c", "a", "b"]);
    expect(mettreEnPremier(["a", "b"], "a")).toEqual(["a", "b"]);
  });

  it("monte ou descend un chantier d'un cran dans la limite de la liste", () => {
    expect(deplacerChantier(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(deplacerChantier(["a", "b", "c"], "b", 1)).toEqual(["a", "c", "b"]);
    expect(deplacerChantier(["a", "b"], "a", -1)).toEqual(["a", "b"]);
  });

  it("calcule l'étiquette et le milieu d'un tracé routier réel", () => {
    expect(libelleTroncon("1 → 2", 24, 18.4)).toEqual("1 → 2 · 24 min · 18 km");
    expect(dureeCourte(75)).toEqual("1 h 15");
    expect(milieuTrace([[47.2, -1.5], [47.3, -1.4], [47.4, -1.3]])).toEqual([47.3, -1.4]);
    expect(milieuTrace([])).toBeNull();
  });
});