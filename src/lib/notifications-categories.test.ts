import { describe, expect, it } from "bun:test";
import { categorieNotification } from "./notifications-categories";

describe("séparation des notifications", () => {
  it("range les demandes clients à part", () => {
    expect(categorieNotification("demande")).toBe("demandes");
    expect(categorieNotification("devis_accepte")).toBe("demandes");
  });
  it("range le reste dans l'exploitation", () => {
    for (const t of ["chantier_termine", "partenaire_dossier", "document_signe", "photos_telechargees", "rappel_rdv"]) {
      expect(categorieNotification(t)).toBe("exploitation");
    }
  });
});
