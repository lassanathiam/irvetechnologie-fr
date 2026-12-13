import { describe, expect, it as test } from "bun:test";
import { ETATS_CHANTIER, choixEtat, etatChantier } from "@/lib/etat-chantier";

const MAINTENANT = new Date("2026-12-13T12:00:00+01:00").getTime();

describe("état d'un chantier dans la liste du Planning", () => {
  test("un seul état de fin est proposé : Terminé, jamais Réalisé", () => {
    expect(ETATS_CHANTIER.map((e) => e.l)).toEqual(["À planifier", "Planifié", "Confirmé", "À replanifier", "Travaux en cours", "Partiellement réalisé", "Terminé", "Annulé"]);
    expect(etatChantier({ statut: "realise", date_debut: "2026-12-01T09:00:00+01:00" }, MAINTENANT)).toBe("termine");
  });
  test("un dossier sans date fixée atterrit dans À planifier", () => {
    expect(etatChantier({ statut: "planifie", date_debut: "2026-12-20T09:00:00+01:00", date_a_confirmer: true }, MAINTENANT)).toBe("a_planifier");
  });
  test("un rendez-vous dépassé et non fait passe À replanifier", () => {
    expect(etatChantier({ statut: "planifie", date_debut: "2026-12-10T09:00:00+01:00" }, MAINTENANT)).toBe("a_replanifier");
    expect(etatChantier({ statut: "non_realise", date_debut: "2026-12-20T09:00:00+01:00" }, MAINTENANT)).toBe("a_replanifier");
    expect(etatChantier({ statut: "confirme", date_debut: "2026-12-20T09:00:00+01:00" }, MAINTENANT)).toBe("confirme");
  });
  test("planifier un chantier sans date ou dépassé demande d'abord une date", () => {
    expect(choixEtat({ statut: "planifie", date_debut: "2026-12-10T09:00:00+01:00" }, "planifie", MAINTENANT)).toEqual({ action: "date_requise" });
    expect(choixEtat({ statut: "planifie", date_debut: "2026-12-20T09:00:00+01:00", date_a_confirmer: true }, "confirme", MAINTENANT)).toEqual({ action: "date_requise" });
  });
  test("les autres choix enregistrent l'état correspondant", () => {
    const futur = { statut: "planifie", date_debut: "2026-12-20T09:00:00+01:00" };
    expect(choixEtat(futur, "planifie", MAINTENANT)).toEqual({ action: "aucune" });
    expect(choixEtat(futur, "a_replanifier", MAINTENANT)).toEqual({ action: "statut", statut: "non_realise" });
    expect(choixEtat(futur, "a_planifier", MAINTENANT)).toEqual({ action: "a_planifier" });
    expect(choixEtat(futur, "termine", MAINTENANT)).toEqual({ action: "statut", statut: "termine" });
  });
});

import { sansDateFixee } from "@/lib/etat-chantier";

describe("chantier à planifier et listes d'interventions", () => {
  test("sans date fixée et non commencé, il n'a pas de jour d'intervention", () => {
    expect(sansDateFixee({ date_a_confirmer: true })).toBe(true);
  });
  test("une date fixée ou des travaux commencés le gardent dans les interventions", () => {
    expect(sansDateFixee({ date_a_confirmer: false })).toBe(false);
    expect(sansDateFixee({ date_a_confirmer: true, demarre_at: "2026-12-10T09:00:00Z" })).toBe(false);
  });
});
