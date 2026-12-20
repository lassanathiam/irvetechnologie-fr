import { describe, expect, it } from "bun:test";
import { patchImportPlanning, rapprochementPlanning, termineAujourdhui } from "./import-planning";
import type { RdvExtrait } from "./import-rdv.functions";

const ligne: RdvExtrait = { client_nom: "Marie Dupont", adresse: "12 rue du Stade", client_telephone: "0611223344", client_email: null, cp_ville: null, reseau_client: null, designation: null, numero_dossier: "CST 02012345", notes: null, date_debut: "2026-12-10T09:00:00Z", creneau_fin: null, type: "installation" };
const dossier = { id: "existant", client_nom: "Marie Dupont", adresse: "12 rue du Stade", partenaire: "ENSIO", notes: "N° dossier : CST 02012345", date_debut: "2026-11-01T09:00:00Z", statut: "planifie", type: "installation" };
const AVANT_DATE = Date.parse("2026-12-04T12:00:00Z");

describe("Import : chantiers existants", () => {
  it("signale un chantier du même donneur d'ordre à la même adresse sans le rapprocher d'office", () => {
    const hotel = { ...ligne, client_nom: "ibis Styles Nantes St Herblain", adresse: "29 Bis Rue Bobby Sands", cp_ville: "44800 Saint-Herblain", client_telephone: null, numero_dossier: null };
    const qovoltis = { ...dossier, id: "qovoltis", client_nom: "QOVOLTIS", adresse: "29 Rue Bobby Sands", cp_ville: "44800 SAINT-HERBLAIN", partenaire: "ICR ENERGY SYSTEM", notes: null };
    const res = rapprochementPlanning(hotel, [qovoltis], "ICR ENERGY SYSTEM");
    expect(res.dossier).toBeNull();
    expect(res.adresseIdentique.map((d) => d.id)).toEqual(["qovoltis"]);
    expect(rapprochementPlanning(hotel, [qovoltis], "ICR ENERGY SYSTEM", false, "qovoltis").dossier?.id).toBe("qovoltis");
    expect(rapprochementPlanning(hotel, [{ ...qovoltis, cp_ville: "35000 Rennes" }], "ICR ENERGY SYSTEM").adresseIdentique).toEqual([]);
    expect(rapprochementPlanning(hotel, [{ ...qovoltis, adresse: "31 Rue Bobby Sands" }], "ICR ENERGY SYSTEM").adresseIdentique).toEqual([]);
  });
  it("retrouve le chantier existant et ne change que sa date", () => {
    const patch = patchImportPlanning({ ...dossier, client_telephone: "0699999999" }, { ...ligne, client_nom: "Autre nom", adresse: "Autre adresse" }, AVANT_DATE);
    expect(rapprochementPlanning(ligne, [dossier], "ENSIO").dossier?.id).toBe("existant");
    expect(patch["date_debut"]).toBe("2026-12-10T09:00:00.000Z");
    expect(Object.hasOwn(patch, "client_telephone")).toBe(false);
    expect(Object.hasOwn(patch, "adresse")).toBe(false);
  });
  it("complète seulement un champ vide du chantier", () => {
    expect(patchImportPlanning(dossier, ligne, AVANT_DATE)["client_telephone"]).toBe("0611223344");
  });
  it("ne bloque jamais quand plusieurs chantiers correspondent : choisit le plus récent, modifiable", () => {
    const res = rapprochementPlanning(ligne, [dossier, { ...dossier, id: "recent", date_debut: "2026-11-20T09:00:00Z" }], "ENSIO");
    expect(res.ambigu).toBe(false);
    expect(res.dossier?.id).toBe("recent");
    expect(rapprochementPlanning(ligne, [dossier, { ...dossier, id: "recent" }], "ENSIO", false, "existant").dossier?.id).toBe("existant");
  });
  it("retrouve aussi un chantier terminé et facturé, puis le rouvre à la nouvelle date sans toucher la facturation", () => {
    const ancien = { ...dossier, statut: "termine", termine_at: "2026-11-01T12:00:00Z", statut_facturation: "facture", archive: true };
    expect(rapprochementPlanning(ligne, [ancien], "ENSIO").dossier?.id).toBe("existant");
    const patch = patchImportPlanning(ancien, ligne, AVANT_DATE);
    expect([patch["statut"], patch["termine_at"], patch["archive"]]).toEqual(["planifie", null, false]);
    expect(Object.hasOwn(patch, "statut_facturation")).toBe(false);
  });
  it("une date passée met à jour la date sans rouvrir un chantier terminé", () => {
    const patch = patchImportPlanning({ ...dossier, statut: "termine", termine_at: "2026-11-01T12:00:00Z" }, { ...ligne, date_debut: "2026-11-02T09:00:00Z" }, AVANT_DATE);
    expect(patch["date_debut"]).toBe("2026-11-02T09:00:00.000Z");
    expect(Object.hasOwn(patch, "statut")).toBe(false);
  });
  it("propose une intervention supplémentaire quand le type diffère", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null, type: "maintenance" }, [{ ...dossier, notes: null }], "ENSIO").supplementaireConseille).toBe(true);
    expect(rapprochementPlanning(ligne, [dossier], "ENSIO").supplementaireConseille).toBe(false);
  });
  it("une intervention supplémentaire choisie crée un nouveau chantier", () => {
    expect(rapprochementPlanning(ligne, [dossier], "ENSIO", true).dossier).toBeNull();
  });
  it("ne confond ni deux numéros différents ni deux donneurs d’ordre ni un chantier annulé", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: "CST 02099999" }, [dossier], "ENSIO").dossier).toBeNull();
    expect(rapprochementPlanning(ligne, [dossier], "AXIANS").dossier).toBeNull();
    expect(rapprochementPlanning(ligne, [{ ...dossier, statut: "annule" }], "ENSIO").dossier).toBeNull();
  });
  it("retrouve le chantier même si le numéro manque d’un côté", () => {
    expect(rapprochementPlanning({ ...ligne, numero_dossier: null }, [dossier], "ENSIO").dossier?.id).toBe("existant");
    expect(rapprochementPlanning(ligne, [{ ...dossier, notes: null }], "ENSIO").dossier?.id).toBe("existant");
  });
  it("conserve la date actuelle et les notes de terrain quand la fiche n’a pas de date", () => {
    const patch = patchImportPlanning({ ...dossier, notes: "Accès portail confirmé" }, { ...ligne, date_debut: null }, AVANT_DATE);
    expect(Object.hasOwn(patch, "date_debut")).toBe(false);
    expect(patch["notes"]).toContain("Accès portail confirmé");
  });
  it("n’écrase jamais un autre client qui partage un code marché ENSIO (ex. 10S00550) ou un code commun", () => {
    const autreClient = { ...dossier, id: "lanoe", client_nom: "LANOE Florence", adresse: "46 Rue des Mauges", client_telephone: "0600000001", notes: "N° dossier : 10S00550" };
    const becquet = { ...ligne, client_nom: "M. ALEXANDRE BECQUET", adresse: "13 Rue François Mitterrand", client_telephone: "0608637312", numero_dossier: "10S00550" };
    expect(rapprochementPlanning(becquet, [autreClient], "ENSIO").dossier).toBeNull();
    // Même avec un code quelconque partagé entre deux clients différents, aucun rapprochement abusif.
    expect(rapprochementPlanning({ ...becquet, numero_dossier: "REF-COMMUNE-99" }, [{ ...autreClient, notes: "N° dossier : REF-COMMUNE-99" }], "ENSIO").dossier).toBeNull();
  });
});

describe("Import : chantier terminé le jour même", () => {
  const soir = Date.parse("2026-12-12T20:42:00Z");
  it("n'est pas repris d'office quand il a été terminé aujourd'hui", () => {
    expect(termineAujourdhui({ ...dossier, statut: "termine", termine_at: "2026-12-12T13:50:14Z" }, soir)).toBe(true);
  });
  it("reste repris quand il a été terminé un autre jour ou n'est pas terminé", () => {
    expect(termineAujourdhui({ ...dossier, statut: "termine", termine_at: "2026-12-11T13:50:14Z" }, soir)).toBe(false);
    expect(termineAujourdhui(dossier, soir)).toBe(false);
    expect(termineAujourdhui(null, soir)).toBe(false);
  });
});
