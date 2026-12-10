import { describe, expect, it } from "bun:test";
import { rendezVousPasseNonFait, statutAffiche } from "@/lib/echec-chantier";
import { categoriePlanning } from "@/lib/pilotage-planning";

const maintenant = new Date("2026-12-10T22:14:00Z").getTime(); // 23 h 14 à Paris, le 10

describe("rendez-vous passés non faits → À replanifier", () => {
  it("un rendez-vous d'hier jamais démarré est à replanifier", () => {
    const r = { date_debut: "2026-12-09T08:00:00Z", statut: "planifie" };
    expect(rendezVousPasseNonFait(r, maintenant)).toBe(true);
    expect(statutAffiche(r, maintenant)).toBe("non_realise");
    expect(categoriePlanning({ ...r, technicien: "Paul" }, maintenant)).toBe("a_replanifier");
  });
  it("un rendez-vous d'aujourd'hui, même dépassé de quelques heures, reste programmé", () => {
    const r = { date_debut: "2026-12-10T08:00:00Z", statut: "confirme", technicien: "Paul" };
    expect(rendezVousPasseNonFait(r, maintenant)).toBe(false);
    expect(categoriePlanning(r, maintenant)).toBe("programmes");
  });
  it("un chantier démarré, terminé, en pause, annulé ou sans date fixée n'est pas concerné", () => {
    const hier = "2026-12-09T08:00:00Z";
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "planifie", demarre_at: hier }, maintenant)).toBe(false);
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "termine" }, maintenant)).toBe(false);
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "planifie", termine_at: hier }, maintenant)).toBe(false);
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "en_pause" }, maintenant)).toBe(false);
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "annule" }, maintenant)).toBe(false);
    expect(rendezVousPasseNonFait({ date_debut: hier, statut: "planifie", date_a_confirmer: true }, maintenant)).toBe(false);
  });
  it("une nouvelle date à venir le remet en programmé, et un problème signalé reste prioritaire", () => {
    expect(categoriePlanning({ date_debut: "2026-12-15T08:00:00Z", statut: "planifie", technicien: "Paul" }, maintenant)).toBe("programmes");
    expect(categoriePlanning({ date_debut: "2026-12-09T08:00:00Z", statut: "planifie", probleme: true }, maintenant)).toBe("problemes");
  });
});
