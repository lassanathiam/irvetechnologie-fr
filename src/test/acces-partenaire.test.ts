import { describe, expect, it } from "bun:test";
import { accesOuvert, accesSansCode } from "@/lib/acces-partenaire";

describe("accès à l'espace partenaire", () => {
  it("par défaut, le code à 6 chiffres reste obligatoire", () => {
    expect(accesSansCode({ pin_hash: null, acces_sans_code: false })).toBe(false);
    expect(accesOuvert({ pin_hash: null, acces_sans_code: false })).toBe(false);
    expect(accesSansCode({ pin_hash: "x", acces_sans_code: null })).toBe(false);
    expect(accesOuvert({ pin_hash: "x", acces_sans_code: false })).toBe(true);
  });
  it("accès sans code activé : le lien suffit, avec ou sans code déjà créé", () => {
    expect(accesSansCode({ pin_hash: null, acces_sans_code: true })).toBe(true);
    expect(accesOuvert({ pin_hash: null, acces_sans_code: true })).toBe(true);
    expect(accesOuvert({ pin_hash: "x", acces_sans_code: true })).toBe(true);
  });
});
