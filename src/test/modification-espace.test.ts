import { describe, expect, it } from "bun:test";
import { changementsDossier, chantierModifiable, debutSaisi, saisieModification } from "@/lib/modification-espace";

const avant = { type: "installation", adresse: "1 rue du Stade", cp_ville: "44522 Mésanger", date_debut: "2026-12-15T12:30:00.000Z", date_a_confirmer: false, client_telephone: "0611223344" };
const meme = { type: "installation" as const, adresse: "1 rue du Stade", cp_ville: "44522 Mésanger", date: "2026-12-15", heure: "13:30", client_telephone: "0611223344" };

describe("modification d'un dossier par un partenaire ou un sous-traitant", () => {
  it("reste possible avant les travaux, en pause ou à replanifier", () => {
    expect(chantierModifiable({ statut: "planifie" })).toBe(true);
    expect(chantierModifiable({ statut: "en_pause", demarre_at: "2026-12-01T08:00:00Z" })).toBe(true);
    expect(chantierModifiable({ statut: "non_realise" })).toBe(true);
  });
  it("est fermée une fois les travaux en cours, terminés, annulés ou facturés", () => {
    expect(chantierModifiable({ statut: "en_cours" })).toBe(false);
    expect(chantierModifiable({ statut: "planifie", termine_at: "2026-12-01T08:00:00Z" })).toBe(false);
    expect(chantierModifiable({ statut: "realise" })).toBe(false);
    expect(chantierModifiable({ statut: "annule" })).toBe(false);
    expect(chantierModifiable({ statut: "planifie", statut_facturation: "facture" })).toBe(false);
  });
  it("lit la date et l'heure à l'heure de Paris", () => {
    expect(debutSaisi("2026-12-15", "13:30")).toBe("2026-12-15T12:30:00.000Z");
    expect(debutSaisi("2026-07-01", "")).toBe("2026-07-01T06:00:00.000Z");
    expect(debutSaisi("", "09:00")).toBeNull();
  });
  it("ne signale que ce qui change vraiment", () => {
    expect(changementsDossier(avant, meme)).toEqual([]);
    const c = changementsDossier(avant, { ...meme, type: "maintenance", date: "2026-12-16", heure: "09:00" });
    expect(c).toHaveLength(2);
    expect(c[0]).toContain("Installation → Maintenance");
    expect(c[1]).toContain("16/12/2026");
    expect(changementsDossier(avant, { ...meme, date: "" })[0]).toContain("à confirmer");
  });
  it("refuse une adresse vide ou une heure invalide", () => {
    expect(saisieModification.safeParse({ ...meme, adresse: " " }).success).toBe(false);
    expect(saisieModification.safeParse({ ...meme, heure: "25:00" }).success).toBe(false);
  });
});
