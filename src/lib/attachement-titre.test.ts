import { describe, expect, it } from "bun:test";
import { clientFinalAttachement, titreAttachement } from "./attachement-titre";

describe("clientFinalAttachement", () => {
  it("lit le client final sur un attachement initial de la semaine", () => {
    expect(clientFinalAttachement({ objet: "Semaine 42 (12/10/2026 au 18/10/2026) — LEBORGNE Bruno" })).toEqual("LEBORGNE Bruno");
  });

  it("lit le client final sur un document TS séparé", () => {
    expect(clientFinalAttachement({ objet: "TS · Travaux supplémentaires — AT-2026-0026 — Semaine 42 (12/10/2026 au 18/10/2026) — KERSBERT Christophe" })).toEqual("KERSBERT Christophe");
  });

  it("ne sort pas la plage de dates quand l'objet ne contient aucun client", () => {
    expect(clientFinalAttachement({ objet: "Attachement semaine 42 — du 12/10/2026 au 18/10/2026" })).toEqual(null);
  });

  it("ne sort pas le numéro de l'attachement initial quand le client est inconnu", () => {
    expect(clientFinalAttachement({ objet: "TS · Travaux supplémentaires — AT-2026-0074 — Semaine 42 (12/10/2026 au 18/10/2026)" })).toEqual(null);
  });

  it("reste muet sur un objet hors semaine", () => {
    expect(clientFinalAttachement({ objet: "Pose de bornes de recharge" })).toEqual(null);
    expect(clientFinalAttachement({ objet: null })).toEqual(null);
  });

  it("affiche le client dans le titre de la liste", () => {
    expect(titreAttachement({ numero: "AT-2026-0077", objet: "TS · Travaux supplémentaires — AT-2026-0026 — Semaine 42 (12/10/2026 au 18/10/2026) — KERSBERT Christophe" })).toEqual("AT-2026-0077 — KERSBERT Christophe");
    expect(titreAttachement({ numero: "AT-2026-0074", objet: "Pose de bornes de recharge" })).toEqual("AT-2026-0074");
  });
});

describe("noms issus des chantiers liés", () => {
  it("affiche le résident même si l’objet ne contient que la semaine", () => {
    expect(titreAttachement({ numero: "AT-2026-0113", objet: "Attachement semaine 49 — du 30/11/2026 au 06/12/2026", chantiers: [{ client_nom: "BOITTIN CHRISTOPHE" }] })).toBe("AT-2026-0113 — BOITTIN CHRISTOPHE");
  });
  it("regroupe les noms sans répéter un client présent sur plusieurs lignes", () => {
    expect(titreAttachement({ numero: "AT-2026-0114", chantiers: [{ client_nom: " BURNEL Guillaume " }, { client_nom: "BURNEL Guillaume" }, { client_nom: "NIGEN-CHAIDRON Sophie" }] })).toBe("AT-2026-0114 — BURNEL Guillaume · NIGEN-CHAIDRON Sophie");
  });
  it("privilégie le chantier lié à un ancien nom dans l’objet", () => {
    expect(clientFinalAttachement({ objet: "Semaine 49 — ANCIEN NOM", chantiers: [{ client_nom: "BOITTIN CHRISTOPHE" }] })).toBe("BOITTIN CHRISTOPHE");
  });
});
