import { describe, expect, it } from "bun:test";
import { cleBordereau, prixDuClient } from "./bordereau-donneur";

const prix = [
  { id: "a", actif: true, donneur_ordre: "axians" },
  { id: "e", actif: true, donneur_ordre: "ensio" },
  { id: "i", actif: true, donneur_ordre: "icr" },
  { id: "i2", actif: false, donneur_ordre: "icr" },
];

describe("un bordereau par client", () => {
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
