import { describe, expect, it as test } from "bun:test";
import { actionDepot, complementsFiche, depotALireAuto, depotRelisible, lireResultat, rdvCreable, reponseLecture, type RdvLu } from "@/lib/lecture-depot";

const base = { interne_partenaire: false, mode_integration: "equipe", statut: "en_attente", lecture_statut: null, lecture_at: null };
const t0 = Date.parse("2026-12-11T12:00:00Z");
const lu: RdvLu = { client_nom: "Claire Martin", client_telephone: "0611223344", client_email: null, adresse: "3 rue des Lilas", cp_ville: "44000 Nantes", date_debut: "2026-12-15T09:30", creneau_fin: "11:00", type: "installation", designation: "Borne 7 kW", numero_dossier: null, notes: null, reseau_client: null };

describe("lecture automatique des dépôts", () => {
  test("un dépôt confié à l'entreprise est lu tout seul, une seule fois", () => {
    expect(depotALireAuto(base, t0)).toBe(true);
    expect(depotALireAuto({ ...base, lecture_statut: "faite" }, t0)).toBe(false);
    expect(depotALireAuto({ ...base, lecture_statut: "echec" }, t0)).toBe(false);
  });
  test("un planning interne du partenaire n'est jamais lu par l'entreprise", () => {
    expect(depotALireAuto({ ...base, interne_partenaire: true }, t0)).toBe(false);
    expect(depotALireAuto({ ...base, mode_integration: "direct" }, t0)).toBe(false);
    expect(depotALireAuto({ ...base, statut: "traite" }, t0)).toBe(false);
  });
  test("une lecture en cours n'est reprise qu'après cinq minutes", () => {
    const encours = { ...base, lecture_statut: "en_cours", lecture_at: "2026-12-11T11:58:00Z" };
    expect(depotALireAuto(encours, t0)).toBe(false);
    expect(depotRelisible(encours, t0)).toBe(false);
    expect(depotALireAuto({ ...encours, lecture_at: "2026-12-11T11:50:00Z" }, t0)).toBe(true);
  });
  test("après un échec, seule l'équipe peut relancer", () => {
    expect(depotRelisible({ ...base, lecture_statut: "echec", lecture_at: "2026-12-11T11:59:00Z" }, t0)).toBe(true);
  });
  test("aucun rendez-vous sans nom de client ni adresse", () => {
    expect(rdvCreable(lu)).toBe(true);
    expect(rdvCreable({ client_nom: "Client à préciser", adresse: "3 rue des Lilas" })).toBe(false);
    expect(rdvCreable({ client_nom: "Claire Martin", adresse: "" })).toBe(false);
    expect(actionDepot("planning", null, [{ client_nom: null, adresse: null }])).toBe("aucune");
    expect(actionDepot("planning", null, [lu])).toBe("creer_rdv");
  });
  test("une fiche liée à un chantier est rangée, jamais transformée en nouveaux rendez-vous", () => {
    expect(actionDepot("fiche", "abc", [lu, lu])).toBe("ranger_fiche");
    expect(actionDepot("fiche", null, [lu])).toBe("aucune");
  });
  test("une fiche ne complète que les champs vides", () => {
    const chantier = { client_telephone: "0699999999", client_email: null, cp_ville: null, designation: "Déjà saisi", reseau_client: null, creneau_fin: null, date_a_confirmer: false, statut: "planifie" };
    const { maj, libelles } = complementsFiche(chantier, lu);
    expect(maj).toEqual({ cp_ville: "44000 Nantes" });
    expect(libelles).toEqual(["code postal et ville"]);
  });
  test("la date d'une fiche n'est reprise que si elle restait à confirmer", () => {
    const chantier = { client_telephone: "x", client_email: "x", cp_ville: "x", designation: "x", reseau_client: "x", creneau_fin: null, date_a_confirmer: true, statut: "planifie" };
    expect(complementsFiche(chantier, lu).maj).toEqual({ date_debut_paris: "2026-12-15T09:30", creneau_fin: "11:00" });
    expect(complementsFiche({ ...chantier, statut: "en_cours" }, lu).maj).toEqual({});
  });
  test("le résultat enregistré est relu prudemment", () => {
    expect(lireResultat(null)).toBeNull();
    const r = lireResultat({ genre: "planning", resume: "ok", crees: [{ id: "1", client_nom: "A", adresse: "B" }, { client_nom: "sans id" }], existants: ["C", 3] });
    expect(r?.crees.length).toBe(1);
    expect(r?.existants).toEqual(["C"]);
    expect(reponseLecture(r!, "creer_rdv")).toBe("1 rendez-vous créé(s) après lecture automatique ; 1 déjà au planning, conservé(s) sans modification.");
  });
});
