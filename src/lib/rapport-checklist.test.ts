import { describe, expect, it } from "bun:test";
import { allOk, checklistFor, checklistEnregistree, sectionsRapport } from "./rapport-checklist";

describe("Réponses de fin de chantier", () => {
  it("ne coche jamais automatiquement la garantie", () => {
    expect(allOk(checklistFor("conformite"))["livraison.garantie"]).toEqual(undefined);
  });
  it("n'ajoute pas de réponses aux points masqués, y compris la garantie", () => {
    expect(checklistEnregistree({ "terre.continuite": "ok" })).toEqual({ "terre.continuite": "ok" });
  });
  it("conserve une garantie décochée ou sans objet après enregistrement", () => {
    expect(checklistEnregistree({ "livraison.garantie": "na", "essais.essai_vehicule": "nc" })).toEqual({ "livraison.garantie": "na", "essais.essai_vehicule": "nc" });
    expect(checklistEnregistree({})["livraison.garantie"]).toEqual(undefined);
  });
  it("affiche les réponses historiques du mode essentiel dans le document", () => {
    expect(sectionsRapport("conformite", { "pose.essai_vehicule": "nc" }).some((s) => s.key === "pose" && s.items.some((i) => i.key === "essai_vehicule"))).toBe(true);
  });
});