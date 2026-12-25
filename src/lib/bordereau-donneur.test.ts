import { describe, expect, it } from "bun:test";
import { cleBordereau, prixDuClient, prixIcrParMarche, bordereauDesChantiers, autoliquidationDuClient } from "./bordereau-donneur";
import { computeTotals } from "./billing";

const prix = [
  { id: "a", actif: true, donneur_ordre: "axians" },
  { id: "e", actif: true, donneur_ordre: "ensio" },
  { id: "i", actif: true, donneur_ordre: "icr" },
  { id: "i2", actif: false, donneur_ordre: "icr" },
];

describe("un bordereau par client", () => {
  it("ICR applique 20 % même si l’autoliquidation est demandée", () => {
    const auto = autoliquidationDuClient("ICR ENERGY SYSTEM", true);
    expect(auto).toBe(false);
    const totals = computeTotals([{ quantite: 1, prix_unitaire: 575, tva: auto ? 0 : 20 }], 0);
    expect(totals.total_tva).toBe(115);
    expect(totals.total_ttc).toBe(690);
  });
  it("conserve le régime des autres clients", () => {
    expect(autoliquidationDuClient("ENSIO", true)).toBe(true);
    expect(autoliquidationDuClient("AXIANS", true)).toBe(true);
    expect(autoliquidationDuClient("Autre client", false)).toBe(false);
  });
  it("ICR ne reçoit que les prix ICR", () => {
    expect(prixDuClient(prix, "ICR ENERGY SYSTEM").map((l) => l.id)).toEqual(["i"]);
  });
  it("ENSIO, aussi appelé NCO, ne reçoit que les prix ENSIO", () => {
    expect(prixDuClient(prix, "ENSIO SAS").map((l) => l.id)).toEqual(["e"]);
    expect(prixDuClient(prix, "NCO").map((l) => l.id)).toEqual(["e"]);
  });
  it("Axians et Infratel ne reçoivent que les prix Axians", () => {
    expect(prixDuClient(prix, "AXIANS (VINCI Energies)").map((l) => l.id)).toEqual(["a"]);
    expect(prixDuClient(prix, "INFRATEL SERVICES").map((l) => l.id)).toEqual(["a"]);
  });
  it("un client sans bordereau ne reçoit les prix de personne", () => {
    expect(cleBordereau("PURENERGIES")).toBeNull();
    expect(prixDuClient(prix, "PURENERGIES")).toEqual([]);
    expect(prixDuClient(prix, null)).toEqual([]);
  });
});

describe("séparation des bordereaux ICR", () => {
  const lignes = [
    { id: "maison", categorie: "Maison individuelle" },
    { id: "pro", categorie: "B2B" },
  ];
  it("B2C ne propose que maison individuelle", () => {
    expect(prixIcrParMarche(lignes, "b2c").map(l => l.id)).toEqual(["maison"]);
  });
  it("B2B ne propose que les professionnels", () => {
    expect(prixIcrParMarche(lignes, "b2b").map(l => l.id)).toEqual(["pro"]);
  });
  it("ne devine pas un marché ICR", () => {
    expect(prixIcrParMarche(lignes, null)).toEqual([]);
  });
  it("ouvre un chantier ICR sous ICR et non ENSIO", () => {
    expect(bordereauDesChantiers([{ partenaire: "ICR ENERGY SYSTEM" }])).toBe("icr");
  });
  it("refuse les chantiers de clients différents ou inconnus", () => {
    expect(bordereauDesChantiers([{ partenaire: "ICR" }, { partenaire: "ENSIO" }])).toBeNull();
    expect(bordereauDesChantiers([{ partenaire: "PURENERGIES" }])).toBeNull();
  });
});
