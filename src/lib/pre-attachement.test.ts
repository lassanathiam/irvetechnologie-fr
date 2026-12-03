import { describe, expect, it } from "bun:test";
import {
  ARTICLE_DEPLACEMENT_TS,
  ARTICLE_TS_SUPPLEMENTAIRE,
  TYPES_MAINTENANCE,
  articlePoseBorne,
  articlePourMaintenance,
  normaliserArticlesRetour,
  totalPreAttachementHt,
} from "./pre-attachement";

describe("pre-attachement retour travaux", () => {
  it("propose les 4 typologies de maintenance demandées", () => {
    expect(TYPES_MAINTENANCE.map((t) => t.id)).toEqual([
      "probleme_installation",
      "mise_en_service",
      "remise_en_etat",
      "remplacement_borne",
    ]);
    expect(articlePourMaintenance("mise_en_service").prix_unitaire).toBe(120);
    expect(articlePourMaintenance("probleme_installation").prix_unitaire).toBe(150);
    expect(articlePourMaintenance("remise_en_etat").prix_unitaire).toBe(150);
    expect(articlePourMaintenance("remplacement_borne").prix_unitaire).toBe(150);
  });

  it("fixe le déplacement à 100 € et le TS supplémentaire à 150 €", () => {
    expect(ARTICLE_DEPLACEMENT_TS.prix_unitaire).toBe(100);
    expect(ARTICLE_DEPLACEMENT_TS.tes).toBe(true);
    expect(ARTICLE_TS_SUPPLEMENTAIRE.prix_unitaire).toBe(150);
    expect(ARTICLE_TS_SUPPLEMENTAIRE.tes).toBe(true);
    expect(totalPreAttachementHt([ARTICLE_DEPLACEMENT_TS, ARTICLE_TS_SUPPLEMENTAIRE])).toBe(250);
  });

  it("prépare la pose de borne selon la puissance et filtre les entrées invalides", () => {
    expect(articlePoseBorne("7.4 kW").libelle).toContain("7.4 kW");
    expect(articlePoseBorne("22 kW").libelle).toContain("11 - 22 kW");
    const propre = normaliserArticlesRetour([
      { code: "a", libelle: "Déplacement", quantite: 1, prix_unitaire: 100, tes: true },
      { code: "b", libelle: "", quantite: 1, prix_unitaire: 50 },
      { code: "c", libelle: "Invalide", quantite: 0, prix_unitaire: 50 },
    ]);
    expect(propre.length).toBe(1);
    expect(propre[0]?.prix_unitaire).toBe(100);
  });
});