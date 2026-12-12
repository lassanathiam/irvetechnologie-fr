import { describe, expect, it as test } from "bun:test";
import { RETENUE_DEFAUT_PCT, montantSousTraitant, partSousTraitant } from "@/lib/sous-traitance";

describe("retenue de sous-traitance", () => {
  test("50 € sont retenus sur 300 € de prestation", () => {
    expect(partSousTraitant(300, RETENUE_DEFAUT_PCT)).toEqual({ retenue: 50, part: 250 });
  });
  test("le même taux s'applique à toutes les prestations", () => {
    expect(partSousTraitant(450, RETENUE_DEFAUT_PCT)).toEqual({ retenue: 75, part: 375 });
    expect(partSousTraitant(120, RETENUE_DEFAUT_PCT)).toEqual({ retenue: 20, part: 100 });
  });
  test("un montant saisi à la main n'est jamais remplacé", () => {
    expect(montantSousTraitant(200, 300, RETENUE_DEFAUT_PCT)).toBe(200);
  });
  test("sans prix de prestation, rien n'est calculé", () => {
    expect(montantSousTraitant(null, 0, RETENUE_DEFAUT_PCT)).toBeNull();
    expect(montantSousTraitant(null, 300, RETENUE_DEFAUT_PCT)).toBe(250);
  });
});
