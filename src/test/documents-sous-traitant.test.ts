import { describe, expect, it as test } from "bun:test";
import { chantiersFacturables, documentRecevable, etapeAvancement, etapeFinance, piecesManquantes, totauxFinance, validitePiece } from "@/lib/documents-sous-traitant";

const MAINTENANT = new Date("2026-12-12T10:00:00+01:00").getTime();
const fini = { id: "a", statut: "termine", termine_at: "2026-12-10T15:00:00Z", date_debut: "2026-12-10T08:00:00Z", montant_sous_traitant_ht: 250 };
const autre = { id: "b", statut: "termine", termine_at: "2026-12-11T15:00:00Z", date_debut: "2026-12-11T08:00:00Z", montant_sous_traitant_ht: 100 };
const prevu = { id: "c", statut: "confirme", termine_at: null, date_debut: "2026-12-20T08:00:00Z", montant_sous_traitant_ht: 250 };

describe("avancement vu par le sous-traitant", () => {
  test("les états suivent ceux du Planning", () => {
    expect(etapeAvancement(prevu, MAINTENANT)).toBe("a_venir");
    expect(etapeAvancement({ statut: "en_cours", date_debut: "2026-12-12T08:00:00Z" }, MAINTENANT)).toBe("en_cours");
    expect(etapeAvancement({ statut: "en_pause", date_debut: "2026-12-11T08:00:00Z" }, MAINTENANT)).toBe("a_reprendre");
    expect(etapeAvancement(fini, MAINTENANT)).toBe("termine");
  });
  test("un rendez-vous passé non fait est à reprendre, un annulé disparaît", () => {
    expect(etapeAvancement({ statut: "confirme", date_debut: "2026-12-01T08:00:00Z" }, MAINTENANT)).toBe("a_reprendre");
    expect(etapeAvancement({ statut: "annule", date_debut: "2026-12-01T08:00:00Z" }, MAINTENANT)).toBeNull();
  });
});

describe("finances du sous-traitant", () => {
  const factures = [{ id: "f1", numero: "F-12", rendezvous_ids: ["a"], paye_at: null }];
  test("un chantier non terminé n'est pas à facturer", () => {
    expect(etapeFinance(prevu, [], MAINTENANT)).toBeNull();
  });
  test("terminé sans facture, puis facturé, puis payé", () => {
    expect(etapeFinance(fini, [], MAINTENANT)).toBe("a_facturer");
    expect(etapeFinance(fini, factures, MAINTENANT)).toBe("facture");
    expect(etapeFinance(fini, [{ ...factures[0]!, paye_at: "2026-12-12T09:00:00Z" }], MAINTENANT)).toBe("paye");
  });
  test("un chantier déjà facturé ne peut pas être facturé deux fois", () => {
    expect(chantiersFacturables([fini, autre, prevu], factures, MAINTENANT).map((r) => r.id)).toEqual(["b"]);
  });
  test("les totaux par étape additionnent la part du sous-traitant", () => {
    const t = totauxFinance([fini, autre, prevu], factures, MAINTENANT);
    expect(t.a_facturer).toEqual({ nb: 1, montant: 100 });
    expect(t.facture).toEqual({ nb: 1, montant: 250 });
    expect(t.paye).toEqual({ nb: 0, montant: 0 });
  });
});

describe("pièces administratives", () => {
  test("seuls PDF et images de 8 Mo maximum sont acceptés", () => {
    expect(documentRecevable("kbis.pdf", 1000)).toBe(true);
    expect(documentRecevable("assurance.JPG", 1000)).toBe(true);
    expect(documentRecevable("kbis.exe", 1000)).toBe(false);
    expect(documentRecevable("kbis.pdf", 9 * 1024 * 1024)).toBe(false);
  });
  test("une pièce est signalée 30 jours avant sa fin, puis expirée", () => {
    expect(validitePiece(null, MAINTENANT)).toBe("valide");
    expect(validitePiece("2027-06-30", MAINTENANT)).toBe("valide");
    expect(validitePiece("2026-12-31", MAINTENANT)).toBe("bientot");
    expect(validitePiece("2026-12-11", MAINTENANT)).toBe("expiree");
  });
  test("Kbis, assurance, URSSAF et RIB sont attendus ; une pièce expirée redevient manquante", () => {
    expect(piecesManquantes([], MAINTENANT).map((p) => p.cle)).toEqual(["kbis", "assurance", "urssaf", "rib"]);
    const docs = [
      { categorie: "kbis", expire_le: null, created_at: "2026-12-01" },
      { categorie: "assurance", expire_le: "2026-11-30", created_at: "2026-01-01" },
      { categorie: "urssaf", expire_le: null, created_at: "2026-12-01" },
      { categorie: "rib", expire_le: null, created_at: "2026-12-01" },
    ];
    expect(piecesManquantes(docs, MAINTENANT).map((p) => p.cle)).toEqual(["assurance"]);
  });
});

import { jalonsDossier, ligneDuChantier } from "@/lib/documents-sous-traitant";

describe("suivi du dossier vu par le sous-traitant", () => {
  const base = { rdvId: "a", attId: "att", etape: 2, envoyeLe: null, consulteLe: null, valideLe: null, vues: 0, commande: null, receptionneLe: null, factureId: null };
  test("sans attachement, aucun jalon n'est acquis", () => {
    expect(Object.values(jalonsDossier(null)).some(Boolean)).toBe(false);
  });
  test("chaque jalon suit un fait réel", () => {
    expect(jalonsDossier(base)).toEqual({ attachement: true, envoye: false, consulte: false, commande: false, receptionne: false, facturation: false });
    const avance = jalonsDossier({ ...base, etape: 5, envoyeLe: "2026-12-01", consulteLe: "2026-12-02", commande: "45001", receptionneLe: "2026-12-05" });
    expect(avance).toEqual({ attachement: true, envoye: true, consulte: true, commande: true, receptionne: true, facturation: false });
    expect(jalonsDossier({ ...base, etape: 6, commande: "45001", factureId: "f" }).facturation).toBe(true);
  });
  test("l'attachement initial représente le chantier, pas son supplément", () => {
    const ts = { ...base, attId: "ts", ts: true, factureId: "f" };
    expect(ligneDuChantier("a", [ts, base])?.attId).toBe("att");
    expect(ligneDuChantier("z", [ts, base])).toBeNull();
  });
});

import { etapeDossier } from "@/lib/documents-sous-traitant";

describe("colonne du chantier dans le suivi des attachements", () => {
  const rien = { attachement: false, envoye: false, consulte: false, commande: false, receptionne: false, facturation: false };
  test("sans attachement, le chantier attend en préparation", () => {
    expect(etapeDossier(rien)).toBe("preparation");
  });
  test("le chantier occupe la colonne de son étape la plus avancée", () => {
    expect(etapeDossier({ ...rien, attachement: true })).toBe("attachement");
    expect(etapeDossier({ ...rien, attachement: true, envoye: true })).toBe("envoye");
    expect(etapeDossier({ ...rien, attachement: true, envoye: true, consulte: true })).toBe("consulte");
    expect(etapeDossier({ ...rien, attachement: true, envoye: true, commande: true })).toBe("commande");
    expect(etapeDossier({ ...rien, attachement: true, envoye: true, consulte: true, commande: true, receptionne: true })).toBe("receptionne");
    expect(etapeDossier({ ...rien, attachement: true, envoye: true, commande: true, facturation: true })).toBe("facturation");
  });
});
