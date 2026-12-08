import { describe, expect, it as test } from "bun:test";
import * as XLSX from "xlsx";
import { lireRdvSansIA } from "./import-chantier-local";
import { texteClasseur, texteCsv } from "./fichier-chantier-local";

const maintenant = new Date(2026, 11, 8);

describe("planning de plusieurs rendez-vous sans IA", () => {
  test("Excel avec titres libres, dates et heures : une intervention par ligne", async () => {
    const ws = XLSX.utils.aoa_to_sheet([
      ["Planning semaine 50"], [],
      ["Date", "Heure", "Nom client", "Adresse installation", "CP", "Ville", "Tél. portable", "Technicien"],
      [new Date(2026, 11, 9), new Date(1899, 11, 30, 8, 30), "DUPONT Jean", "12 rue des Lilas", "44100", "Nantes", "0612345678", "Rayen"],
      [new Date(2026, 11, 10, 14, 0), "", "MARTIN Paul", "3 allée du Bois", 35000, "Rennes", "0611111111", "Rayen"],
      [new Date(2026, 11, 11), "", "DURAND Léa", "8 place de l'Eglise", "49000", "Angers", "", ""],
    ], { cellDates: true });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "S");
    const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const rows = lireRdvSansIA(await texteClasseur(buf), maintenant);
    expect(rows.length).toBe(3);
    expect(rows[0]?.client_nom).toBe("DUPONT Jean");
    expect(rows[0]?.adresse).toBe("12 rue des Lilas");
    expect(rows[0]?.cp_ville).toBe("44100 Nantes");
    expect(rows[0]?.date_debut).toBe("2026-12-09T08:30");
    expect(rows[0]?.client_telephone).toBe("0612345678");
    expect(rows[1]?.date_debut).toBe("2026-12-10T14:00");
    expect(rows[2]?.date_debut).toBe(null);
    expect(rows[2]?.notes).toContain("11/12/2026");
  });
  test("CSV à virgules : date française conservée", () => {
    const csv = new TextEncoder().encode('Nom,Prénom,Adresse,Code postal,Ville,Date RDV,Heure\nDupont,Jean,"12, rue A",44100,Nantes,09/12/2026,9h\nMartin,Paul,3 rue B,35000,Rennes,10/12/2026,14:30\n');
    const rows = lireRdvSansIA(texteCsv(csv.buffer as ArrayBuffer), maintenant);
    expect(rows.length).toBe(2);
    expect(rows[0]?.client_nom).toBe("Dupont Jean");
    expect(rows[0]?.date_debut).toBe("2026-12-09T09:00");
    expect(rows[1]?.date_debut).toBe("2026-12-10T14:30");
  });
  test("capture ou PDF : une ligne par rendez-vous, sans titres de colonnes", () => {
    const rows = lireRdvSansIA("PLANNING ENSIO\n09/12/2026 08h30 DUPONT Jean 12 rue des Lilas 44100 Nantes 06 12 34 56 78\n09/12/2026 14h00 MARTIN Paul 3 allée du Bois 35000 Rennes 06.11.11.11.11\n10/12/2026 9h Mme DURAND 8 place de l'Eglise 49000 Angers", maintenant);
    expect(rows.length).toBe(3);
    expect(rows[0]?.client_nom).toBe("DUPONT Jean");
    expect(rows[0]?.adresse).toBe("12 rue des Lilas");
    expect(rows[0]?.date_debut).toBe("2026-12-09T08:30");
    expect(rows[1]?.client_nom).toBe("MARTIN Paul");
    expect(rows[1]?.date_debut).toBe("2026-12-09T14:00");
    expect(rows[1]?.client_telephone).toBe("0611111111");
    expect(rows[2]?.date_debut).toBe("2026-12-10T09:00");
  });
  test("planning par journée : le titre du jour date les lignes suivantes", () => {
    const rows = lireRdvSansIA("Mardi 9 décembre\n8h30 M. Dupont\n12 rue des Lilas\n44100 Nantes\n14h Mme Martin\n3 rue du Stade 44522 Mésanger\nMercredi 10 décembre\n9h00 M. Durand 8 route de Paris 49000 Angers", maintenant);
    expect(rows.length).toBe(3);
    expect(rows[0]?.date_debut).toBe("2026-12-09T08:30");
    expect(rows[0]?.cp_ville).toBe("44100 Nantes");
    expect(rows[1]?.client_nom).toBe("Mme Martin");
    expect(rows[1]?.date_debut).toBe("2026-12-09T14:00");
    expect(rows[2]?.date_debut).toBe("2026-12-10T09:00");
  });
  test("une fiche à rubriques avec deux adresses reste un seul dossier", () => {
    const rows = lireRdvSansIA("Client : Mme Dupont\nAdresse : 12 rue des Lilas\n44100 Nantes\nTéléphone : 06 12 34 56 78\nSous-traitant : IRVE Technologie\n1 rue du Stade 44522 Mésanger", maintenant);
    expect(rows.length).toBe(1);
  });
  test("un numéro de téléphone n'est jamais lu comme une date", () => {
    expect(lireRdvSansIA("Mme Dupont 12 rue A 44100 Nantes 06.12.34.56.78 à 9h", maintenant)[0]?.date_debut).toBe(null);
  });
});
