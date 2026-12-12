import { describe, expect, it as test } from "bun:test";
import { RETENUE_DEFAUT_PCT, intervenantReconnu, listeIntervenants, montantSousTraitant, partSousTraitant } from "@/lib/sous-traitance";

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

describe("intervenants d'un sous-traitant", () => {
  const mrPro = ["Rayen", "Mohamed Ali"];
  test("un chantier confié à Rayen est reconnu, quelle que soit l'écriture", () => {
    expect(intervenantReconnu(" rayen ", mrPro)).toBe(true);
    expect(intervenantReconnu("MOHAMED ALI", mrPro)).toBe(true);
  });
  test("un autre technicien qui partage un prénom n'est jamais rattaché", () => {
    expect(intervenantReconnu("Altaj Mohamed", mrPro)).toBe(false);
    expect(intervenantReconnu("Lassana Thiam", mrPro)).toBe(false);
    expect(intervenantReconnu(null, mrPro)).toBe(false);
  });
  test("la liste saisie est nettoyée et sans doublon", () => {
    expect(listeIntervenants("Rayen, rayen ;  Mohamed  Ali\n")).toEqual(["Rayen", "Mohamed Ali"]);
  });
});
