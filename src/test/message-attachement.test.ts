import { describe, expect, it as test } from "bun:test";
import { ligneSupplement, messageAOuvrir, montantSupplement, reponsePossible, saisieSupplement } from "@/lib/message-attachement";

describe("message au donneur d'ordre sur un attachement", () => {
  test("la fenêtre ne s'ouvre que si un message a été saisi", () => {
    expect(messageAOuvrir({ message_client: "  ", statut: "envoye" }, null)).toBeNull();
    expect(messageAOuvrir({ message_client: "Trop de temps passé au tirage", statut: "envoye" }, null)).toBe("Trop de temps passé au tirage");
  });
  test("pas de fenêtre sur un document annulé, refusé ou facturé, ni avec une réponse en attente", () => {
    const m = "Temps perdu";
    expect(messageAOuvrir({ message_client: m, statut: "annule" }, null)).toBeNull();
    expect(messageAOuvrir({ message_client: m, statut: "refuse" }, null)).toBeNull();
    expect(messageAOuvrir({ message_client: m, statut: "accepte", facture_id: "f" }, null)).toBeNull();
    expect(reponsePossible({ statut: "envoye" }, { statut: "en_attente", nature: "supplement" })).toBe(false);
  });
  test("une fois le supplément ajouté, la fenêtre ne revient plus ; après un refus elle revient", () => {
    const a = { message_client: "Temps perdu", statut: "accepte" };
    expect(messageAOuvrir(a, { nature: "supplement", statut: "acceptee" })).toBeNull();
    expect(messageAOuvrir({ ...a, statut: "envoye" }, { nature: "supplement", statut: "refusee" })).toBe("Temps perdu");
  });
  test("le supplément devient une ligne TES d'une unité au montant accordé", () => {
    expect(ligneSupplement(" 2 h de tirage en plus ", 80.004)).toEqual({ libelle: "Revalorisation accordée par le donneur d’ordre", description: "2 h de tirage en plus", quantite: 1, prix_unitaire: 80, tes: true });
    expect(montantSupplement({ nature: "supplement", statut: "en_attente", lignes: [ligneSupplement("x", 80)] })).toBe(80);
    expect(montantSupplement({ nature: "valorisation", statut: "en_attente", lignes: [{ quantite: 1, prix_unitaire: 500 }] })).toBe(0);
  });
  test("note, nom et montant positif obligatoires", () => {
    expect(saisieSupplement.safeParse({ signataire_nom: "Paul Durand", note: "Accord", montant: 50 }).success).toBe(true);
    expect(saisieSupplement.safeParse({ signataire_nom: "Paul Durand", note: "Accord", montant: 0 }).success).toBe(false);
    expect(saisieSupplement.safeParse({ signataire_nom: "P", note: "Accord", montant: 50 }).success).toBe(false);
    expect(saisieSupplement.safeParse({ signataire_nom: "Paul Durand", note: "", montant: 50 }).success).toBe(false);
  });
});
