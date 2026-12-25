import { describe, expect, it } from "bun:test";
import { demandeOuverte, etapeDemande } from "./suivi-demande";

describe("avancement d'une demande client", () => {
  it("reste nouvelle tant qu'aucun devis n'existe", () => {
    expect(etapeDemande("nouveau", [])).toBe("nouvelle");
    expect(etapeDemande("accepte", [])).toBe("devis_a_faire");
  });
  it("suit le devis proposé au client", () => {
    expect(etapeDemande("nouveau", [{ statut: "brouillon" }])).toBe("devis_prepare");
    expect(etapeDemande("nouveau", [{ statut: "envoye" }])).toBe("devis_envoye");
    expect(etapeDemande("nouveau", [{ statut: "envoye", viewed_at: "2026-12-25T10:00:00Z" }])).toBe("devis_consulte");
  });
  it("l'acceptation vient du client, même si l'équipe avait noté un refus", () => {
    expect(etapeDemande("refuse", [{ statut: "envoye" }, { statut: "accepte" }])).toBe("accepte");
  });
  it("un devis converti en facture passe en facturé", () => {
    expect(etapeDemande("accepte", [{ statut: "accepte", facture_id: "f1" }])).toBe("facture");
  });
  it("le refus du client ou le classement ferment la demande", () => {
    expect(etapeDemande("nouveau", [{ statut: "refuse" }])).toBe("refuse");
    expect(etapeDemande("refuse", [{ statut: "envoye" }])).toBe("refuse");
    expect(etapeDemande("clos", [{ statut: "accepte" }])).toBe("sans_suite");
    expect(demandeOuverte("refuse")).toBe(false);
    expect(demandeOuverte("devis_envoye")).toBe(true);
  });
});
