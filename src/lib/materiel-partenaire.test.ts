import { describe, expect, it } from "bun:test";
import { materielPartenaireSchema } from "./materiel-partenaire";

describe("Matériel partenaire", () => {
  it("accepte un retrait en agence indépendamment de la livraison sur place", () => {
    expect(materielPartenaireSchema.parse("recupere_agence")).toBe("recupere_agence");
    expect(materielPartenaireSchema.parse("sur_place")).toBe("sur_place");
  });
  it("conserve les états historiques et refuse un état inconnu", () => {
    expect(materielPartenaireSchema.parse("en_cours")).toBe("en_cours");
    expect(materielPartenaireSchema.parse("envoye")).toBe("envoye");
    expect(materielPartenaireSchema.safeParse("inconnu").success).toBe(false);
  });
});