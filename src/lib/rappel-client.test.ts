import { describe, expect, it } from "bun:test";
import { commandesManquantes, motifRappel, preparerRappel, rappelEncoreValable } from "./rappel-client";
import type { LigneSuivi } from "./etape-chantier";

const l = (cle: string, etape: LigneSuivi["etape"], montantHt: number, extra: Partial<LigneSuivi> = {}): LigneSuivi => ({
  cle, rdvId: cle, attId: `att-${cle}`, attNumero: `AT-${cle}`, ts: false, client: cle, donneur: "ENSIO", ville: null, date: null, montantHt,
  commande: null, receptionneLe: null, factureId: null, factureNumero: null, deposeLe: null, payeLe: null, envoyeLe: null,
  consulteLe: null, derniereConsultation: null, vues: 0, valideLe: null, statutPlanning: "termine", etape, recuSansCommande: false, ...extra,
});

describe("rappel client", () => {
  it("réunit les envoyés et consultés sans commande dans un seul rappel", () => {
    const lignes = [l("a", 3, 120), l("b", 4, 150), l("c", 4, 90, { factureId: "facture-c" }), l("d", 2, 50), l("e", 5, 70), l("f", 6, 80), l("g", 4, 40, { attId: null }), l("h", 4, 30, { commande: "CST123" })];
    const groupe = commandesManquantes(lignes);
    expect(groupe.map((x) => x.cle)).toEqual(["a", "b", "c"]);
    const rappel = preparerRappel(lignes, groupe.map((x) => x.cle));
    expect(rappel.commandes.map((x) => x.cle)).toEqual(["a", "b", "c"]);
    expect(rappel.receptions).toEqual([]);
    expect(rappel.totalCommandes).toBe(360);
    expect(rappel.attIds.length).toBe(3);
  });
  it("attend la commande aux étapes 3 et 4, la réception à l'étape 6", () => {
    expect(motifRappel({ etape: 3 })).toBe("commande");
    expect(motifRappel({ etape: 4 })).toBe("commande");
    expect(motifRappel({ etape: 6 })).toBe("reception");
    expect(motifRappel({ etape: 5 })).toBeNull();
    expect(motifRappel({ etape: 7 })).toBeNull();
  });
  it("ne garde que les chantiers cochés en attente du client", () => {
    const r = preparerRappel([l("a", 4, 150), l("b", 6, 400), l("c", 5, 90), l("d", 3, 120)], ["a", "b", "c"]);
    expect(r.commandes.map((x) => x.cle)).toEqual(["a"]);
    expect(r.receptions.map((x) => x.cle)).toEqual(["b"]);
    expect(r.ignores).toBe(1);
    expect(r.totalCommandes).toBe(150);
    expect(r.totalReceptions).toBe(400);
  });
  it("ignore un chantier sans attachement", () => {
    expect(preparerRappel([l("a", 4, 150, { attId: null })], ["a"]).commandes).toEqual([]);
  });
  it("n'affiche plus à la réception un rappel fait pour la commande, avant la facture", () => {
    expect(rappelEncoreValable(6, "2026-12-16T09:19:00Z", "2026-12-18T15:00:00Z")).toBe(false);
    expect(rappelEncoreValable(6, "2026-12-16T09:21:00Z", "2026-12-05T10:00:00Z")).toBe(true);
    expect(rappelEncoreValable(4, "2026-12-16T09:19:00Z", null)).toBe(true);
    expect(rappelEncoreValable(6, null, "2026-12-05T10:00:00Z")).toBe(false);
  });
});
