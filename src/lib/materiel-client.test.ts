import { describe, expect, it as test } from "bun:test";
import { numeroSerieDepuisCode, peutPoser, peutRecevoir, peutRemettre, totauxMateriel } from "./materiel-client";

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
});
