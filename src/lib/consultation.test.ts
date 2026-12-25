import { describe, expect, it } from "bun:test";
import { consultationComptee } from "./consultation";

describe("comptage des consultations", () => {
  it("compte l'ouverture par le client", () => {
    expect(consultationComptee({ equipe: false })).toBe(true);
  });
  it("ne compte jamais l'ouverture par l'équipe", () => {
    expect(consultationComptee({ equipe: true })).toBe(false);
    expect(consultationComptee({ equipe: false, interne: true })).toBe(false);
  });
});
