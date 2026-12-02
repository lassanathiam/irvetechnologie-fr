import { describe, expect, it } from "bun:test";
import { patchImportPlanning, rapprochementPlanning } from "./import-planning";
import type { RdvExtrait } from "./import-rdv.functions";

const ligne: RdvExtrait = { client_nom: "Marie Dupont", adresse: "12 rue du Stade", client_telephone: null, client_email: null, cp_ville: null, reseau_client: null, designation: null, numero_dossier: "CST 02012345", notes: null, date_debut: "2026-12-10T09:00:00Z", creneau_fin: null, type: "installation" };
const dossier = { id: "existant", client_nom: "Marie Dupont", adresse: "12 rue du Stade", partenaire: "ENSIO", notes: "N° dossier : CST 02012345", date_debut: "2026-11-01T09:00:00Z", statut: "planifie" };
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
  it("retrouve sans numéro par le nom et l’adresse même si le dossier est ancien", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null }, [dossier], "ENSIO").dossier?.id).toBe("existant");
  });
  it("conserve la date, les coordonnées absentes et les notes de terrain", () => {
    const patch = patchImportPlanning({ ...dossier, notes: "Accès portail confirmé" }, { ...ligne, date_debut: null });
    expect(Object.hasOwn(patch, "date_debut")).toBe(false);
    expect(Object.hasOwn(patch, "client_telephone")).toBe(false);
    expect(patch["notes"]).toContain("Accès portail confirmé");
  });
  it("ne modifie ni facturation ni preuves d’un dossier payé", () => {
    const patch = patchImportPlanning({ ...dossier, statut: "termine", statut_facturation: "paye", termine_at: "2026-11-01T12:00:00Z" }, ligne);
    for (const cle of ["statut_facturation", "montant_ht", "termine_at", "archive", "signature_client"]) expect(Object.hasOwn(patch, cle)).toBe(false);
  });
});