import { describe, expect, it } from "bun:test";
import { affectationPartenairePossible, chantierInterne, technicienDuPartenaire } from "@/lib/equipe-partenaire";
import { chantierAAttacher } from "@/lib/etape-chantier";

const ICR = "icr", ENSIO = "ensio";
const interne = { interne_partenaire: true, partenaire_id: ICR, statut: "planifie", termine_at: null, archive: false };

describe("équipe du partenaire", () => {
  it("un partenaire n'affecte que sur ses propres chantiers internes encore ouverts", () => {
    expect(affectationPartenairePossible(interne, ICR)).toBe(true);
    expect(affectationPartenairePossible(interne, ENSIO)).toBe(false);
    expect(affectationPartenairePossible({ ...interne, interne_partenaire: false }, ICR)).toBe(false);
    expect(affectationPartenairePossible({ ...interne, statut: "termine" }, ICR)).toBe(false);
    expect(affectationPartenairePossible({ ...interne, archive: true }, ICR)).toBe(false);
  });
  it("un technicien n'appartient qu'à son partenaire ; ceux de l'entreprise à personne", () => {
    expect(technicienDuPartenaire({ partenaire_id: ICR }, ICR)).toBe(true);
    expect(technicienDuPartenaire({ partenaire_id: ICR }, ENSIO)).toBe(false);
    expect(technicienDuPartenaire({ partenaire_id: null }, ICR)).toBe(false);
  });
  it("un chantier interne n'entre jamais dans la facturation de l'entreprise", () => {
    expect(chantierInterne(interne)).toBe(true);
    expect(chantierAAttacher({ origine: "sous_traitance", statut_facturation: "a_facturer", interne_partenaire: true })).toBe(false);
    expect(chantierAAttacher({ origine: "sous_traitance", statut_facturation: "a_facturer" })).toBe(true);
  });
});
