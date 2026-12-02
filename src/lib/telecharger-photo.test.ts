import { describe, expect, it } from "bun:test";
import { nomFichierPhoto } from "./telecharger-photo";

describe("nomFichierPhoto", () => {
  it("nettoie les accents et espaces pour le nom du client et de la photo", () => {
    expect(nomFichierPhoto("M. Éric Dépôt", "Tableau électrique (ouvert)")).toBe(
      "m-eric-depot-tableau-electrique-ouvert.jpg",
    );
  });

  it("ajoute un numéro quand il y a plusieurs photos dans la même catégorie", () => {
    expect(nomFichierPhoto("Dupont", "Borne posée", 1)).toBe("dupont-borne-posee.jpg");
    expect(nomFichierPhoto("Dupont", "Borne posée", 2)).toBe("dupont-borne-posee-2.jpg");
  });

  it("utilise un nom par défaut si les textes sont vides", () => {
    expect(nomFichierPhoto("", "")).toBe("chantier-photo.jpg");
  });
});