import { describe, expect, it } from "bun:test";
import { minutesTravaillees, operateurTerrain, partiellementRealise, texteTerrain } from "./planning-terrain";

describe("planning terrain", () => {
  it("ne compte pas trois semaines d'arrêt", () => {
    expect(minutesTravaillees({ temps_suivi_depuis: "2026-12-03T08:00:00Z", temps_travail_secondes: 7200, travail_repris_at: null }, Date.parse("2026-12-24T08:00:00Z"))).toBe(120);
  });
  it("cumule une reprise sans inclure l'attente", () => {
    expect(minutesTravaillees({ temps_suivi_depuis: "2026-12-03T08:00:00Z", temps_travail_secondes: 7200, travail_repris_at: "2026-12-24T08:00:00Z" }, Date.parse("2026-12-24T08:30:00Z"))).toBe(150);
  });
  it("ne fabrique pas la durée des anciens passages", () => {
    expect(minutesTravaillees({ temps_suivi_depuis: "2026-12-03T08:00:00Z", temps_travail_secondes: null })).toBeNull();
    expect(minutesTravaillees({ demarre_at: "2026-11-10T08:00:00Z", temps_suivi_depuis: "2026-12-03T08:00:00Z", temps_travail_secondes: 60 })).toBeNull();
  });
  it("regroupe Total en un seul opérateur", () => {
    expect(operateurTerrain("TOTALENERGIES")).toBe("TotalEnergies");
    expect(operateurTerrain("TotalEnergies")).toBe("TotalEnergies");
  });
  it("reconnaît les variantes des opérateurs terrain", () => {
    expect(operateurTerrain("CAP'BORNES")).toBe("CAP BORNES");
    expect(operateurTerrain("TIME2PLUG")).toBe("TIME2PLUG");
    expect(operateurTerrain("Freshline")).toBe("Freshmile");
  });
  it("range les commencés non terminés, jamais les terminés ou les futurs non ouverts", () => {
    expect(partiellementRealise({ statut: "en_cours", demarre_at: "2026-12-03T08:00:00Z" })).toBe(true);
    expect(partiellementRealise({ statut: "termine", demarre_at: "2026-12-03T08:00:00Z" })).toBe(false);
    expect(partiellementRealise({ statut: "planifie" })).toBe(false);
  });
  it("recherche un nom malgré accents et casse", () => {
    expect(texteTerrain("LANOÉ Florence").includes(texteTerrain("lanoe"))).toBe(true);
  });
});