import { describe, expect, it } from "bun:test";
import { designationPassage, facturationPassage, libellePassage, numeroPassage, passagesDuChantier } from "./passages-chantier";
import { chantierAAttacher } from "./etape-chantier";

const origine = { id: "a", date_debut: "2026-11-18T08:00:00Z", statut: "termine", statut_facturation: "facture" };
const deuxieme = { id: "b", passage_origine_id: "a", passage_charge: "a_facturer", date_debut: "2026-12-08T08:00:00Z", statut: "termine", statut_facturation: "a_facturer" };
const troisieme = { id: "c", passage_origine_id: "a", passage_charge: "a_notre_charge", date_debut: "2026-12-20T08:00:00Z", statut: "planifie", statut_facturation: "a_facturer" };
const autre = { id: "z", date_debut: "2026-12-01T08:00:00Z" };
const tous = [troisieme, autre, deuxieme, origine];

describe("Passages d'un chantier", () => {
  it("numérote 1er, 2e, 3e passage dans l'ordre des dates, l'origine en premier", () => {
    expect(passagesDuChantier(troisieme, tous).map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect([origine, deuxieme, troisieme].map((p) => libellePassage(numeroPassage(p, tous)))).toEqual(["1er passage", "2e passage", "3e passage"]);
    expect(numeroPassage(autre, tous)).toBe(1);
  });
  it("un passage annulé ne décale pas les suivants", () => {
    expect(numeroPassage(troisieme, [origine, { ...deuxieme, statut: "annule" }, troisieme])).toBe(2);
  });
  it("le problème ne vient pas de nous : le passage est proposé à la facturation", () => {
    expect(facturationPassage(deuxieme).libelle).toBe("À facturer");
    expect(chantierAAttacher({ origine: "sous_traitance", ...deuxieme })).toBe(true);
  });
  it("le problème vient de nous : réintervention jamais proposée à la facturation", () => {
    expect(facturationPassage(troisieme).libelle).toBe("Réintervention à notre charge · non facturée");
    expect(chantierAAttacher({ origine: "sous_traitance", ...troisieme })).toBe(false);
  });
  it("nomme le nouveau passage sans empiler les anciens préfixes", () => {
    expect(designationPassage("TS / 2e passage — Pose borne", 3, "a_facturer")).toBe("3e passage à facturer — Pose borne");
    expect(designationPassage("2e passage à facturer — Pose borne", 3, "a_notre_charge")).toBe("Réintervention à notre charge — Pose borne");
  });
});
