import { describe, expect, it as test } from "bun:test";
import { dateLocaleImport, lireFicheSansIA, lireRdvSansIA, rubriquesTableau } from "./import-chantier-local";
import { lignesDepuisMots } from "./fichier-chantier-local";

describe("imports de chantier sans IA", () => {
  test("un planning avec un titre et deux clients donne deux interventions gratuites", () => {
    const rows = lireRdvSansIA("Planning ENSIO — 10/12/2026\nClient : Mme Dupont\nAdresse : 12 rue des Lilas\n09h00\nClient : M. Martin\nAdresse : 3 rue du Stade\n14h30", new Date(2026, 11, 4));
    expect(rows.length).toBe(2);
    expect(rows[0]?.client_nom).toBe("Mme Dupont");
    expect(rows[1]?.adresse).toBe("3 rue du Stade");
    expect(rows[0]?.date_debut).toBe("2026-12-10T09:00");
    expect(rows[1]?.date_debut).toBe("2026-12-10T14:30");
  });
  test("plusieurs feuilles de planning sont toutes lues sans importer leurs titres", () => {
    const rows = lireRdvSansIA("Client\tAdresse\tDate\tHeure\nDupont\t12 rue A\t10/12/2026\t09:00\n\nAdresse\tHeure\tClient\tDate\n3 rue B\t14:00\tMartin\t11/12/2026");
    expect(rows.length).toBe(2);
    expect(rows[1]?.client_nom).toBe("Martin");
    expect(rows[1]?.adresse).toBe("3 rue B");
    expect(rows[1]?.date_debut).toBe("2026-12-11T14:00");
  });
  test("texte copié : coordonnées et créneau sans inventer les champs absents", () => {
    const rows = lireRdvSansIA("Client : Mme Dupont\nAdresse : 12 rue des Lilas\n44100 Nantes\n27/10/2026 entre 14h et 16h\nTéléphone : 06 12 34 56 78\nRéseau : BUMP", new Date(2026, 9, 24));
    expect(rows[0]?.client_nom).toEqual("Mme Dupont");
    expect(rows[0]?.adresse).toEqual("12 rue des Lilas");
    expect(rows[0]?.date_debut).toEqual("2026-10-27T14:00");
    expect(rows[0]?.creneau_fin).toEqual("16:00");
    expect(rows[0]?.client_telephone).toEqual("0612345678");
    expect(rows[0]?.reseau_client).toEqual("BUMP");
    expect(rows[0]?.client_email).toEqual(null);
  });
  test("tableau copié : une intervention par ligne et réseau indépendant", () => {
    const rows = lireRdvSansIA("Client\tAdresse\tCP\tVille\tDate\tHeure\tRéseau\nDupont\t12 rue A\t44100\tNantes\t27/10/2026\t09:30\tAMARA\nMartin\t3 rue B\t35000\tRennes\t28/10/2026\t10h\tDKV");
    expect(rows.length).toEqual(2);
    expect(rows[1]?.client_nom).toEqual("Martin");
    expect(rows[1]?.reseau_client).toEqual("DKV");
    expect(rows[0]?.date_debut).toEqual("2026-10-27T09:30");
  });
  test("absence de date ou heure : pas de rendez-vous inventé", () => {
    expect(lireRdvSansIA("Client : Martin\nAdresse : 12 rue A")[0]?.date_debut).toEqual(null);
    expect(dateLocaleImport("27/10/2026")).toEqual(null);
    expect(dateLocaleImport("31/02/2026 10h")).toEqual(null);
  });
  test("une date sans année correspond à la prochaine occurrence", () => {
    expect(dateLocaleImport("27 octobre 9h", new Date(2026, 9, 24))).toEqual("2026-10-27T09:00");
  });
  test("fiche technique : lecture explicite sans inventer un répartiteur", () => {
    const f = lireFicheSansIA("Client : Martin\nPuissance : 7,4 kW\nMonophasé\nLongueur de câble : 18 m\nSans répartiteur");
    expect(f.client_nom).toEqual("Martin");
    expect(f.puissance_borne).toEqual("7,4 kW");
    expect(f.metrage_m).toEqual(18);
    expect(f.repartiteur).toBeFalse();
  });
  test("fiche technique : le technicien de la visite n'est jamais pris pour le client", () => {
    const f = lireFicheSansIA("Visite technique réalisée par : M. Durand Paul\nTechnicien : Durand Paul\nNom : Martin\nPrénom : Sophie\n12 rue des Lilas\n44100 Nantes");
    expect(f.client_nom).toEqual("Martin Sophie");
    expect(f.technicien).toEqual("M. Durand Paul");
  });
  test("rubrique Technicien suivie de Nom : le nom du client reste celui du client", () => {
    const f = lireFicheSansIA("Technicien\nNom : Le Goff\nTél : 06 11 22 33 44\nClient : Mme Bernard\nAdresse : 3 rue B");
    expect(f.client_nom).toEqual("Mme Bernard");
    expect(f.technicien).toEqual("Le Goff");
  });
  test("une phrase n'est jamais prise pour un nom de client", () => {
    const f = lireFicheSansIA("Client : le client souhaite que la borne soit installée dans le garage près du tableau");
    expect(f.client_nom).toEqual(null);
  });
  test("le dossier ne reçoit pas toute la fiche, seulement un court résumé", () => {
    const longue = "Le tableau électrique se trouve au sous-sol. ".repeat(60);
    const f = lireFicheSansIA(`Client : Martin\n${longue}\nPuissance : 7,4 kW\nRemarques : chien dans le jardin`);
    expect(f.resume).toEqual("7,4 kW\nRemarques : chien dans le jardin");
    const rdv = lireRdvSansIA(`Client : Martin\nAdresse : 12 rue A\n${longue}`)[0];
    expect(rdv?.notes).toEqual(null);
  });
});

describe("fiche chantier en tableau prise en photo", () => {
  const fiche = "HLAVATY — QOP021041\nFiche chantier Qovoltis — informations du portail Softr (cadrage technique)\n[\nClient Jean-Philippe HLAVATY\nAdresse 30 Rue du Docteur Laennec, 35550 Pipriac\nTéléphone 06 15 30 07 98\nMail jean-philippe.hlavaty@ parthena.com\nIntervention Lundi 21/12/2026 — horaire et agent(s) à compléter\nMatériel Qobox mini prise T2S — Parthéna\n| Type de pose Borne murale\n1H PL 4";

  test("les rubriques sans deux-points donnent un rendez-vous complet, placé à 8 h quand l'heure manque", () => {
    const rows = lireRdvSansIA(fiche, new Date(2026, 11, 9));
    expect(rows.length).toBe(1);
    const r = rows[0];
    expect(r?.client_nom).toBe("Jean-Philippe HLAVATY");
    expect(r?.adresse).toBe("30 Rue du Docteur Laennec");
    expect(r?.cp_ville).toBe("35550 Pipriac");
    expect(r?.client_telephone).toBe("0615300798");
    expect(r?.client_email).toBe("jean-philippe.hlavaty@parthena.com");
    expect(r?.date_debut).toBe("2026-12-21T08:00");
    expect(r?.designation).toBe("Qobox mini prise T2S");
    expect(r?.numero_dossier).toBe("QOP021041");
    expect(rows[0]?.notes).toContain("Heure à confirmer");
  });

  test("une ligne de titres de colonnes ou une phrase isolée ne devient pas une rubrique", () => {
    expect(rubriquesTableau("Client Adresse Ville\nDupont 3 rue du Stade Nantes")).toBe("Client Adresse Ville\nDupont 3 rue du Stade Nantes");
    expect(rubriquesTableau("Client absent lors du passage")).toBe("Client absent lors du passage");
  });

  test("les mots d'une feuille penchée sont remis sur la bonne ligne", () => {
    const mot = (texte: string, x0: number, y0: number) => ({ texte, x0, x1: x0 + 80, y0, y1: y0 + 30, confiance: 90 });
    expect(lignesDepuisMots([mot("Dupont", 600, 112), mot("Adresse", 100, 145), mot("Client", 100, 100), mot("Nantes", 600, 157), { ...mot("#", 300, 100), confiance: 5 }])).toBe("Client Dupont\nAdresse Nantes");
  });
});
