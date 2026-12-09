import { describe, expect, it as test } from "bun:test";
import { nomOperateur, operateurPourSerie, operateursDuStock, numeroSerieDepuisCode, peutPoser, peutRecevoir, peutRemettre, totauxMateriel } from "./materiel-client";

describe("matériel client : bornes scannées", () => {
  test("le numéro de série est extrait d'une étiquette, d'un lien ou d'un code brut", () => {
    expect(numeroSerieDepuisCode("  qb-2024 00871 ")).toBe("QB-202400871");
    expect(numeroSerieDepuisCode("Model: Qobox mini\nSN: ab12345")).toBe("AB12345");
    expect(numeroSerieDepuisCode("https://fabricant.example/borne/XK99821")).toBe("XK99821");
    expect(numeroSerieDepuisCode("https://fabricant.example/p?sn=zz-4411")).toBe("ZZ-4411");
    expect(numeroSerieDepuisCode("ab")).toBeNull();
  });

  test("une borne n'entre qu'une fois en stock", () => {
    expect(peutRecevoir(null).ok).toBe(true);
    expect(peutRecevoir({ statut: "en_stock", technicien_id: null }).ok).toBe(false);
    expect(peutRecevoir({ statut: "pose", technicien_id: null }).ok).toBe(false);
    expect(peutRecevoir({ statut: "retour", technicien_id: null }).ok).toBe(true);
  });

  test("on ne remet qu'une borne réceptionnée et jamais une borne posée", () => {
    expect(peutRemettre(null, "t1").ok).toBe(false);
    expect(peutRemettre({ statut: "en_stock", technicien_id: null }, "t1").ok).toBe(true);
    expect(peutRemettre({ statut: "remis", technicien_id: "t1" }, "t1").ok).toBe(false);
    expect(peutRemettre({ statut: "remis", technicien_id: "t2" }, "t1").ok).toBe(true);
    expect(peutRemettre({ statut: "pose", technicien_id: "t1" }, "t1").ok).toBe(false);
  });

  test("la pose ne bloque jamais le technicien sauf borne déjà posée ou défectueuse", () => {
    expect(peutPoser({ statut: "remis", technicien_id: "t1" }, "t1", false)).toEqual({ ok: true, info: null });
    expect(peutPoser(null, "t1", false).ok).toBe(true);
    expect(peutPoser({ statut: "en_stock", technicien_id: null }, "t1", false).ok).toBe(true);
    expect(peutPoser({ statut: "remis", technicien_id: "t2" }, "t1", false).ok).toBe(true);
    expect(peutPoser({ statut: "pose", technicien_id: "t1" }, "t1", true).ok).toBe(false);
    expect(peutPoser({ statut: "pose", technicien_id: "t2" }, "t1", false).ok).toBe(false);
    expect(peutPoser({ statut: "retour", technicien_id: null }, "t1", false).ok).toBe(false);
  });

  test("les totaux comptent chaque état", () => {
    expect(totauxMateriel([{ statut: "en_stock" }, { statut: "en_stock" }, { statut: "pose" }])).toEqual({ en_stock: 2, remis: 0, pose: 1, retour: 0 });
  });

  test("une borne se range seule chez l'opérateur dont les numéros commencent pareil", () => {
    const stock = [{ numero_serie: "QOP021041", operateur: "Qovoltis" }, { numero_serie: "QOP021077", operateur: "Qovoltis" }, { numero_serie: "BMP-55010", operateur: "Bump" }, { numero_serie: "ZZ9", operateur: null }];
    expect(operateurPourSerie("QOP021999", null, stock)).toBe("Qovoltis");
    expect(operateurPourSerie("BMP-55999", null, stock)).toBe("Bump");
    expect(operateurPourSerie("XK000001", null, stock)).toBeNull();
    expect(operateurPourSerie("QOP9", null, stock)).toBeNull();
    expect(operateurPourSerie("XK000001", "https://bump-charge.example/b/XK000001", stock)).toBe("Bump");
  });

  test("deux opérateurs aussi proches : rien n'est deviné", () => {
    expect(operateurPourSerie("2024-0003", null, [{ numero_serie: "2024-0001", operateur: "Qovoltis" }, { numero_serie: "2024-0002", operateur: "Bump" }])).toBeNull();
  });

  test("un opérateur déjà créé garde son orthographe", () => {
    expect(nomOperateur("  qovoltis ", ["Qovoltis", "Bump"])).toBe("Qovoltis");
    expect(nomOperateur("DKV", ["Qovoltis"])).toBe("DKV");
    expect(nomOperateur("  ", ["Qovoltis"])).toBeNull();
    expect(operateursDuStock([{ operateur: null, statut: "en_stock" }, { operateur: "Bump", statut: "pose" }, { operateur: "Bump", statut: "en_stock" }])).toEqual([{ nom: "Bump", total: 2, en_stock: 1 }, { nom: null, total: 1, en_stock: 1 }]);
  });

  test("un opérateur créé avec le début de ses numéros range la toute première borne", () => {
    const declares = [{ nom: "Qovoltis", prefixe: "qop" }, { nom: "Bump", prefixe: null }];
    expect(operateurPourSerie("QOP021041", null, [], declares)).toBe("Qovoltis");
    expect(operateurPourSerie("XK000001", null, [], declares)).toBeNull();
    expect(operateurPourSerie("XK000001", "https://bump.example/XK000001", [], declares)).toBe("Bump");
    expect(operateursDuStock([], ["Bump"])).toEqual([{ nom: "Bump", total: 0, en_stock: 0 }]);
  });
});

import { peutDeclarerDefectueuse } from "./materiel-client";
test("borne défectueuse : le bureau à tout moment, le technicien sur son chantier seulement", () => {
  expect(peutDeclarerDefectueuse({ statut: "en_stock", technicien_id: null }, "bureau").ok).toBe(true);
  expect(peutDeclarerDefectueuse({ statut: "pose", technicien_id: "t" }, "bureau").ok).toBe(true);
  expect(peutDeclarerDefectueuse(null, "bureau").ok).toBe(false);
  expect(peutDeclarerDefectueuse(null, "technicien").ok).toBe(true);
  expect(peutDeclarerDefectueuse({ statut: "remis", technicien_id: "t" }, "technicien").ok).toBe(true);
  expect(peutDeclarerDefectueuse({ statut: "pose", technicien_id: "t" }, "technicien", true).ok).toBe(true);
  expect(peutDeclarerDefectueuse({ statut: "pose", technicien_id: "t" }, "technicien", false).ok).toBe(false);
  expect(peutDeclarerDefectueuse({ statut: "retour", technicien_id: null }, "bureau").ok).toBe(false);
});

import { peutSupprimerBorne } from "./materiel-client";
test("suppression d'une borne : en stock ou déclarée défectueuse seulement", () => {
  expect(peutSupprimerBorne("en_stock").ok).toBe(true);
  expect(peutSupprimerBorne("retour").ok).toBe(true);
  expect(peutSupprimerBorne("pose").ok).toBe(false);
  expect(peutSupprimerBorne("remis").ok).toBe(false);
});
