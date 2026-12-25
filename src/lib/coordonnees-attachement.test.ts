import { describe, expect, it } from "bun:test";
import { contactDuDonneur, coordonneesAttachement } from "./coordonnees-attachement";

describe("coordonnées ENSIO des attachements", () => {
  it("conserve l'adresse de facturation et récupère les coordonnées du contact enregistré", () => {
    const result = coordonneesAttachement({ nom: "ENSIO", raison_sociale: "ENSIO SAS (anciennement SAD Télécom)", adresse: "12 avenue Morane Saulnier", cp_ville: "78140 Vélizy-Villacoublay", charge_affaires_email: null }, { email: "jerome.noel@ensio.eu", telephone: "06 10 09 71 49" });
    expect(result.adresse).toEqual("12 avenue Morane Saulnier");
    expect(result.cp_ville).toEqual("78140 Vélizy-Villacoublay");
    expect(result.charge_affaires_email).toEqual("jerome.noel@ensio.eu");
    expect(result.charge_affaires_telephone).toEqual("06 10 09 71 49");
  });
  it("n'écrase pas un contact de facturation déjà renseigné", () => {
    expect(coordonneesAttachement({ nom: "ENSIO", charge_affaires_email: "facturation@exemple.fr" }, { email: "chantier@exemple.fr" }).charge_affaires_email).toEqual("facturation@exemple.fr");
  });
  it("utilise Antoni pour la facturation sans remplacer le siège par son agence", () => {
    const result = coordonneesAttachement({ nom: "ENSIO", adresse: "12 avenue Morane Saulnier, bâtiment Le Breguet", cp_ville: "78140 Vélizy-Villacoublay", charge_affaires_nom: "Antoni GALLELLI", charge_affaires_email: "antoni.gallelli@ensio.eu", charge_affaires_telephone: "06 31 00 19 30" }, { email: "jerome.noel@ensio.eu" });
    expect(result.charge_affaires_email).toEqual("antoni.gallelli@ensio.eu");
    expect(result.charge_affaires_telephone).toEqual("06 31 00 19 30");
    expect(result.cp_ville).toEqual("78140 Vélizy-Villacoublay");
  });
  it("reprend l'adresse de Lucas quand la fiche de facturation ICR n'a pas d'email", () => {
    const icr = { nom: "ICR ENERGY SYSTEM", raison_sociale: "ICR ENERGY SYSTEM", charge_affaires_email: "", charge_affaires_telephone: "" };
    const contacts = [{ nom: "ENSIO", email: "jerome.noel@ensio.eu" }, { nom: "ICR ENERGY SYSTEM", raison_sociale: "ICR energy system", contact_nom: "Lucas", email: "lucas@icrenergysystem.fr", telephone: "0768620094" }];
    const result = coordonneesAttachement(icr, contactDuDonneur(icr, contacts));
    expect(result.charge_affaires_email).toEqual("lucas@icrenergysystem.fr");
    expect(result.charge_affaires_telephone).toEqual("0768620094");
    expect(result.raison_sociale).toEqual("ICR ENERGY SYSTEM");
  });
  it("ne prend jamais le contact d'un autre client", () => {
    const contacts = [{ nom: "ENSIO", email: "jerome.noel@ensio.eu" }];
    expect(contactDuDonneur({ nom: "AXIANS Maintenance Infra Ouest Nantes", raison_sociale: "AXIANS (VINCI Energies)" }, contacts)).toBeNull();
    expect(contactDuDonneur({ nom: "ENSIO", raison_sociale: "ENSIO SAS" }, contacts)?.email).toEqual("jerome.noel@ensio.eu");
  });
});
