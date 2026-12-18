import { describe, expect, it as test } from "bun:test";
import { erreurRegroupement, type AttachementARegrouper } from "./regroupement-attachements";
const att = (id: string, p: Partial<AttachementARegrouper> = {}): AttachementARegrouper => ({ id, numero: id, client_nom: "ENSIO", total_ht: 150, ...p });
describe("regroupement par commande", () => {
  test("deux unitaires à 150 donnent une commande à 300", () => { expect(erreurRegroupement([att("a"), att("b")], "CST CA1", 300)).toBeNull(); });
  test("ne regroupe jamais une facture existante", () => { expect(erreurRegroupement([att("a"), att("b", { facture_id: "f" })], "CA1", 300)).toContain("non facturés"); });
  test("ne mélange pas deux donneurs", () => { expect(erreurRegroupement([att("a"), att("b", { client_nom: "AXIANS" })], "CA1", 300)).toContain("un seul donneur"); });
  test("ne modifie pas automatiquement les prix", () => { expect(erreurRegroupement([att("a"), att("b")], "CA1", 295)).toContain("Aucun prix"); });
  test("refuse une autre commande déjà attribuée", () => { expect(erreurRegroupement([att("a", { bon_commande: "CA2" }), att("b")], "CA1", 300)).toContain("autre commande"); });
  test("inclut les TS avec un principal mais refuse les TS seuls", () => { expect(erreurRegroupement([att("a"), att("b", { attachement_initial_id: "a" })], "CA1", 300)).toBeNull(); expect(erreurRegroupement([att("a", { attachement_initial_id: "c" }), att("b", { attachement_initial_id: "c" })], "CA1", 300)).toContain("principal"); });
  test("exige une commande, deux documents et refuse un document déposé", () => { expect(erreurRegroupement([att("a"), att("b")], "", 300)).toContain("numéro"); expect(erreurRegroupement([att("a")], "CA1", 150)).toContain("deux"); expect(erreurRegroupement([att("a"), att("b", { depose_at: "2026-12-18" })], "CA1", 300)).toContain("non déposés"); });
});