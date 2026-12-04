import { describe, expect, it } from "bun:test";
import { patchImportPlanning, rapprochementPlanning } from "./import-planning";
import type { RdvExtrait } from "./import-rdv.functions";

const ligne: RdvExtrait = { client_nom: "Marie Dupont", adresse: "12 rue du Stade", client_telephone: null, client_email: null, cp_ville: null, reseau_client: null, designation: null, numero_dossier: "CST 02012345", notes: null, date_debut: "2026-12-10T09:00:00Z", creneau_fin: null, type: "installation" };
const dossier = { id: "existant", client_nom: "Marie Dupont", adresse: "12 rue du Stade", partenaire: "ENSIO", notes: "N° dossier : CST 02012345", date_debut: "2026-11-01T09:00:00Z", statut: "planifie" };
function erreurPatch(avant: Parameters<typeof patchImportPlanning>[0]) {
  try { patchImportPlanning(avant, ligne); return null; }
  catch (e) { return e instanceof Error ? e.message : String(e); }
}
describe("Mise à jour du planning importé", () => {
  it("retrouve le même dossier dépassé malgré une date déplacée", () => {
    expect(rapprochementPlanning(ligne, [dossier], "ENSIO").dossier?.id).toBe("existant");
    expect(patchImportPlanning(dossier, ligne)["date_debut"]).toBe("2026-12-10T09:00:00.000Z");
  });
  it("actualise le même dossier quand la date est rapprochée", () => {
    expect(patchImportPlanning({ ...dossier, date_debut: "2026-12-20T09:00:00Z" }, ligne)["date_debut"]).toBe("2026-12-10T09:00:00.000Z");
  });
  it("ajoute un nouveau dossier au lieu de remplacer un autre numéro du même client", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: "CST 02099999" }, [dossier], "ENSIO").dossier).toBeNull();
  });
  it("ne confond pas deux donneurs d’ordre", () => {
    expect(rapprochementPlanning(ligne, [dossier], "AXIANS").dossier).toBeNull();
  });
  it("ne choisit jamais automatiquement entre deux dossiers correspondants", () => {
    expect(rapprochementPlanning(ligne, [dossier, { ...dossier, id: "autre" }], "ENSIO").ambigu).toBe(true);
  });
  it("permet de choisir explicitement un dossier parmi les correspondances", () => {
    const result = rapprochementPlanning(ligne, [dossier, { ...dossier, id: "autre" }], "ENSIO", false, "autre");
    expect(result.dossier?.id).toBe("autre");
    expect(result.ambigu).toBe(false);
    expect(result.correspondances.map((d) => d.id)).toEqual(["existant", "autre"]);
  });
  it("refuse un choix extérieur aux correspondances et protège les dossiers terminés", () => {
    const result = rapprochementPlanning(ligne, [dossier, { ...dossier, id: "termine", statut: "termine" }], "ENSIO", false, "termine");
    expect(result.dossier?.id).toBe("existant");
    expect(result.correspondances.some((d) => d.id === "termine")).toBe(false);
  });
  it("retrouve un dossier ouvert sans référence des deux côtés", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null }, [{ ...dossier, notes: null }], "ENSIO").dossier?.id).toBe("existant");
  });
  it("ne rapproche pas une ligne sans numéro avec un dossier numéroté", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null }, [dossier], "ENSIO").dossier).toBeNull();
  });
  it("ne rapproche pas une nouvelle référence avec un dossier sans numéro", () => {
    expect(rapprochementPlanning(ligne, [{ ...dossier, notes: null }], "ENSIO").dossier).toBeNull();
  });
  it("crée un nouveau SAV pour le client d’une installation sans référence", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null, type: "sav" }, [{ ...dossier, notes: null, type: "installation" }], "ENSIO").dossier).toBeNull();
  });
  it("ne réécrit pas une installation terminée lors d’une nouvelle maintenance sans numéro", () => {
    const ancien = { ...dossier, notes: null, statut: "termine", termine_at: "2026-11-01T12:00:00Z", statut_facturation: "a_facturer" };
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null, type: "maintenance" }, [ancien], "ENSIO").dossier).toBeNull();
    expect(erreurPatch(ancien)).toBe("Ce chantier est clôturé : créez une nouvelle intervention pour conserver son historique.");
    expect(ancien.termine_at).toBe("2026-11-01T12:00:00Z");
  });
  it("protège aussi un chantier clôturé ayant la même référence", () => {
    expect(rapprochementPlanning(ligne, [{ ...dossier, statut: "realise" }], "ENSIO").dossier).toBeNull();
  });
  it("respecte le choix explicite de créer malgré une correspondance ouverte", () => {
    expect(rapprochementPlanning(ligne, [dossier], "ENSIO", true).dossier).toBeNull();
  });
  it("permet la création explicite malgré plusieurs correspondances", () => {
    expect(rapprochementPlanning(ligne, [dossier, { ...dossier, id: "autre" }], "ENSIO", true).ambigu).toBe(false);
  });
  it("conserve la date, les coordonnées absentes et les notes de terrain", () => {
    const patch = patchImportPlanning({ ...dossier, notes: "Accès portail confirmé" }, { ...ligne, date_debut: null });
    expect(Object.hasOwn(patch, "date_debut")).toBe(false);
    expect(Object.hasOwn(patch, "client_telephone")).toBe(false);
    expect(patch["notes"]).toContain("Accès portail confirmé");
  });
  it("ne modifie ni facturation ni preuves d’un dossier payé", () => {
    expect(erreurPatch({ ...dossier, statut: "termine", statut_facturation: "paye", termine_at: "2026-11-01T12:00:00Z" })).toBe("Ce chantier est clôturé : créez une nouvelle intervention pour conserver son historique.");
  });
});