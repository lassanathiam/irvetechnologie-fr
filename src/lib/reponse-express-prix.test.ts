import { describe, expect, it } from "bun:test";
import { ajustementsCatalogueSchema, prixProposition, propositionAutorisee } from "./reponse-express-prix";
import { analyserMarge, palierPourDistance } from "./tarification";
import { CONFIG_DEFAUT, lignesExpress } from "./leads.functions";
import { computeTotals } from "./billing";

describe("ajustements de la réponse express", () => {
  it("autorise une proposition à marge faible, nulle ou négative", () => {
    for (const prixHt of [1290, 800, 100]) {
      const marge = analyserMarge(prixHt * 1.2, { total_ht: 800, detail: null, manquants: [] });
      expect(propositionAutorisee({ etude: false, achat_confirme: true, total_ttc: marge.prix_vente_ttc })).toBe(true);
    }
  });
  it("conserve les blocages sans prix, sans achat confirmé ou avec étude nécessaire", () => {
    expect(propositionAutorisee({ etude: false, achat_confirme: true, total_ttc: null })).toBe(false);
    expect(propositionAutorisee({ etude: false, achat_confirme: true, total_ttc: 0 })).toBe(false);
    expect(propositionAutorisee({ etude: false, achat_confirme: false, total_ttc: 120 })).toBe(false);
    expect(propositionAutorisee({ etude: true, achat_confirme: true, total_ttc: 120 })).toBe(false);
  });
  it("applique le prix HT saisi et la TVA 5,5 %", () => {
    expect(prixProposition(1500, 1299, 5.5)).toBe(1370.45);
  });
  it("garde le HT du catalogue quand seule la TVA change", () => {
    expect(prixProposition(1500, undefined, 5.5)).toBe(1318.75);
    expect(prixProposition(1500, undefined, 20)).toBe(1500);
  });
  it("permet un prix personnalisé même sans forfait enregistré", () => {
    expect(prixProposition(null, 1350, 20)).toBe(1620);
    expect(prixProposition(null, undefined, 20)).toBeNull();
  });
  it("respecte le métrage précis et garde l'étude au-delà de 20 m", () => {
    expect(palierPourDistance(7.5)).toBe(10);
    expect(palierPourDistance(20.01)).toBeNull();
  });
  it("refuse un prix invalide ou un taux négatif", () => {
    const id = "aabbccdd-1234-4567-89ab-123456789abc";
    expect(ajustementsCatalogueSchema.safeParse({ prix_ht: { [id]: -1 } }).success).toBe(false);
    expect(ajustementsCatalogueSchema.safeParse({ tva_pct: -1 }).success).toBe(false);
    expect(ajustementsCatalogueSchema.safeParse({ tva_pct: 101 }).success).toBe(false);
  });
  it("contrôle toujours la marge à partir du taux réellement choisi", () => {
    const revient = { total_ht: 800, manquants: [], detail: null };
    expect(analyserMarge(1371.5, revient, 5.5).marge_ht).toBe(500);
    expect(analyserMarge(1350, revient, 5.5).suffisante).toBe(false);
  });
  it("calcule prix, métrage inclus, supplément, option et TVA sans changer les tarifs", () => {
    const config = { ...CONFIG_DEFAUT, metrage_inclus_m: 5, prix_metre_ht: 7, option_prix_ht: 30 };
    const offre = { id: "essai", libelle: "Borne", descriptif: "Travaux ajustés", prix_ht: 1299 };
    const items = lignesExpress(config, offre, 7.5, true, 5.5);
    expect(items.map((item) => item.tva)).toEqual([5.5, 5.5, 5.5]);
    expect(items[1]?.quantite).toBe(2.5);
    expect(items[1]?.prix_unitaire).toBe(7);
    expect(items[0]?.description).toBe("Travaux ajustés");
    expect(computeTotals(items, 0).total_ht).toBe(1346.5);
    expect(computeTotals(items, 0).total_tva).toBe(74.06);
    expect(computeTotals(items, 0).total_ttc).toBe(1420.56);
    expect(CONFIG_DEFAUT.prix_metre_ht).toBe(18);
  });
});