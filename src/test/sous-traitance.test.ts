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

import { partsArticles, rapprocherMontant } from "@/lib/sous-traitance";

describe("rapprochement des articles saisis sur place", () => {
  const saisie = partsArticles([{ libelle: "Installation borne (7.4 kW)", quantite: 1, prix_unitaire: 300 }, { libelle: "Câble", quantite: 2, prix_unitaire: 60, unite: "m" }], RETENUE_DEFAUT_PCT);
  test("la retenue s'applique à chaque article saisi", () => {
    expect(saisie.articles.map((a) => a.part)).toEqual([250, 100]);
    expect(saisie.total).toBe(350);
  });
  test("sans montant du bureau, la saisie sur place sert de montant", () => {
    expect(rapprocherMontant(null, 350)).toEqual({ montant: 350, source: "articles", ecart: 0 });
    expect(rapprocherMontant(0, 350).montant).toBe(350);
  });
  test("le montant du bureau fait foi et l'écart est signalé", () => {
    expect(rapprocherMontant(250, 350)).toEqual({ montant: 250, source: "bureau", ecart: 100 });
    expect(rapprocherMontant(250, 250).ecart).toBe(0);
    expect(rapprocherMontant(250, null)).toEqual({ montant: 250, source: "bureau", ecart: 0 });
  });
});

import { montantsAttaches } from "@/lib/sous-traitance";

describe("montant validé sur l'attachement, transmis au sous-traitant", () => {
  test("le montant attaché d'un chantier additionne l'attachement et son supplément", () => {
    const m = montantsAttaches([
      { rdvId: "a", attId: "att", montantHt: 300 },
      { rdvId: "a", attId: "ts", montantHt: 60 },
      { rdvId: "b", attId: null, montantHt: 500 },
      { rdvId: null, attId: "att", montantHt: 40 },
    ]);
    expect(m.get("a")).toBe(360);
    expect(m.has("b")).toBe(false);
  });
  test("300 € attachés donnent 250 € au sous-traitant quand le bureau n'a rien saisi d'autre", () => {
    const part = partSousTraitant(300, RETENUE_DEFAUT_PCT).part;
    expect(rapprocherMontant(null, null, part)).toEqual({ montant: 250, source: "attachement", ecart: 0 });
    expect(rapprocherMontant(null, 350, part)).toEqual({ montant: 250, source: "attachement", ecart: 100 });
  });
  test("le montant saisi par le bureau sur le chantier reste prioritaire", () => {
    expect(rapprocherMontant(200, null, 250)).toEqual({ montant: 200, source: "bureau", ecart: 0 });
  });
});
