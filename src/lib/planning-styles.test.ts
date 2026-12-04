import { describe, expect, it } from "bun:test";
import { compteursTechniciens, libelleTypeChantier, styleStatut } from "./planning-styles";

describe("planning-styles", () => {
  it("calcule les compteurs par technicien actif et les non affectés", () => {
    const res = compteursTechniciens(
      [
        { mission_technicien_id: "t1", statut: "planifie" },
        { mission_technicien_id: "t1", statut: "en_cours" },
        { mission_technicien_id: "t2", statut: "en_pause" },
        { mission_technicien_id: null, statut: "planifie" },
      ],
      [
        { id: "t1", nom: "Lassana", actif: true },
        { id: "t2", nom: "Rayen", actif: true },
        { id: "t3", nom: "Ancien", actif: false },
      ],
    );
    expect(res.nonAffectes).toBe(1);
    expect(res.parTechnicien).toEqual([
      { id: "t1", nom: "Lassana", total: 2, enCours: 1, enPause: 0 },
      { id: "t2", nom: "Rayen", total: 1, enCours: 0, enPause: 1 },
    ]);
  });

  it("retourne le libellé du type ou de la nature de dossier", () => {
    expect(libelleTypeChantier("installation", null)).toBe("Installation");
    expect(libelleTypeChantier("maintenance", "SAV urgent")).toBe("SAV urgent");
  });

  it("retourne le style de statut correspondant", () => {
    expect(styleStatut("en_cours").label).toBe("Travaux en cours");
    expect(styleStatut(null).label).toBe("Planifié");
  });
});