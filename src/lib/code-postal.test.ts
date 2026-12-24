import { describe, expect, it } from "bun:test";
import { normaliserCodePostal } from "./code-postal";

describe("normaliserCodePostal", () => {
  it("garde un code postal seul", () => {
    expect(normaliserCodePostal("44522")).toBe("44522");
    expect(normaliserCodePostal("  29200  ")).toBe("29200");
  });

  it("extrait le code postal d'une adresse collée", () => {
    expect(normaliserCodePostal("12 rue des Chênes, 44522 Mésanger")).toBe("44522");
    expect(normaliserCodePostal("44522 Mésanger")).toBe("44522");
  });

  it("garde le premier mot quand il n'y a pas de code à 5 chiffres", () => {
    expect(normaliserCodePostal("1050 Bruxelles")).toBe("1050");
    expect(normaliserCodePostal("")).toBe("");
    expect(normaliserCodePostal(null)).toBe("");
  });

  it("ne dépasse jamais 20 caractères", () => {
    expect(normaliserCodePostal("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa").length).toBe(20);
  });
});
