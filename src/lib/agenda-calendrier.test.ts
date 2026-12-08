import { describe, expect, it as test } from "bun:test";
import { grilleMois, moisVoisin, rdvParJour } from "./agenda-partenaire";

describe("calendrier de l'agenda partenaire", () => {
  test("le mois est affiché en semaines complètes du lundi au dimanche", () => {
    const g = grilleMois("2026-12-08");
    expect(g[0]?.[0]?.jour).toBe("2026-11-30");
    expect(g[0]?.[1]).toEqual({ jour: "2026-12-01", dansMois: true });
    expect(g.at(-1)?.[6]?.jour).toBe("2027-01-03");
    expect(g.every((s) => s.length === 7)).toBe(true);
    expect(moisVoisin("2026-12-08", 1)).toBe("2027-01-01");
    expect(moisVoisin("2026-01-15", -1)).toBe("2025-12-01");
  });
  test("chaque jour liste ses rendez-vous, sans les annulés ni les dates à confirmer", () => {
    const jours = rdvParJour([
      { date_debut: "2026-12-09T13:00:00Z", technicien: "Rayen" },
      { date_debut: "2026-12-09T07:30:00Z", technicien: "Lassana" },
      { date_debut: "2026-12-09T08:00:00Z", statut: "annule" },
      { date_debut: "2026-12-09T08:00:00Z", date_a_confirmer: true },
      { date_debut: "2026-12-01T08:00:00Z", demarre_at: "2026-12-10T08:00:00Z" },
    ]);
    expect(jours.get("2026-12-09")?.map((d) => d.technicien)).toEqual(["Lassana", "Rayen"]);
    expect(jours.get("2026-12-10")?.length).toBe(1);
    expect(jours.has("2026-12-01")).toBe(false);
    expect(rdvParJour([{ date_debut: "2026-12-09T13:00:00Z", technicien: "Rayen" }, { date_debut: "2026-12-09T07:30:00Z", technicien: "Lassana" }], "Rayen").get("2026-12-09")?.length).toBe(1);
  });
});
