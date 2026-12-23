import { describe, expect, it } from "bun:test";
import { etatLienDossier, limiteLienDossier, telechargeDepuisEnvoi } from "./lien-dossier";

const jour = 24 * 60 * 60 * 1000;
const fin = "2026-10-01T10:00:00Z";

describe("lien de téléchargement du dossier", () => {
  it("expire 30 jours après la fin du chantier", () => {
    const r = { termine_at: fin };
    expect(limiteLienDossier(r)).toBe(new Date(fin).getTime() + 30 * jour);
    expect(etatLienDossier(r, new Date(fin).getTime() + 29 * jour).etat).toBe("en_attente");
    expect(etatLienDossier(r, new Date(fin).getTime() + 31 * jour).etat).toBe("expire");
  });
  it("un renvoi redonne 30 jours à partir du renvoi", () => {
    const r = { termine_at: fin, lien_dossier_renvoye_at: "2026-12-23T21:00:00Z" };
    expect(limiteLienDossier(r)).toBe(new Date("2026-12-23T21:00:00Z").getTime() + 30 * jour);
    expect(etatLienDossier(r, new Date("2026-12-30T00:00:00Z").getTime()).etat).toBe("en_attente");
  });
  it("un téléchargement d'avant le renvoi ne vaut pas accusé", () => {
    const r = { termine_at: fin, photos_zip_downloaded_at: "2026-10-05T10:00:00Z", lien_dossier_renvoye_at: "2026-12-23T21:00:00Z" };
    expect(telechargeDepuisEnvoi(r)).toBe(false);
    expect(telechargeDepuisEnvoi({ ...r, photos_zip_downloaded_at: "2026-12-24T08:00:00Z" })).toBe(true);
    expect(etatLienDossier({ termine_at: fin, photos_zip_downloaded_at: "2026-10-05T10:00:00Z" }, Date.parse("2027-01-01")).etat).toBe("telecharge");
  });
  it("aucun lien tant que le chantier n'est pas terminé", () => {
    expect(etatLienDossier({ statut: "planifie", date_debut: fin }, Date.now()).etat).toBe("indisponible");
  });
});
