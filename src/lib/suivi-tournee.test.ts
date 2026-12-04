import { describe, expect, it } from "bun:test";
import {
  detecterRetardChantier,
  estimerTrajetApproximatif,
  prochainChantierTournee,
  type RdvTournee,
} from "./suivi-tournee";

const base = (over: Partial<RdvTournee>): RdvTournee => ({
  id: "1",
  client_nom: "Client A",
  date_debut: "2026-12-04T09:00:00",
  statut: "confirme",
  technicien: "Lassana",
  lat: 47.43,
  lng: -1.23,
  ...over,
});

describe("prochainChantierTournee", () => {
  it("suit d'abord l'ordre exact d'une tournée enregistrée", () => {
    const r1 = base({ id: "1", tournee_id: "t1", tournee_ordre: 1 });
    const r2 = base({
      id: "2",
      client_nom: "Client B",
      tournee_id: "t1",
      tournee_ordre: 2,
      date_debut: "2026-12-04T12:00:00",
      lat: 47.218,
      lng: -1.553,
    });
    const r3 = base({
      id: "3",
      client_nom: "Client C",
      tournee_id: "t1",
      tournee_ordre: 3,
      date_debut: "2026-12-04T15:00:00",
    });
    const res = prochainChantierTournee([r3, r1, r2], r1);
    expect(res?.suivant.id).toBe("2");
    expect(res?.depuisTournee).toBe(true);
    expect((res?.trajet?.km ?? 0) > 20).toBe(true);
  });

  it("retombe sur le prochain chantier du même jour et même technicien si pas de tournée", () => {
    const r1 = base({ id: "1", date_debut: "2026-12-04T09:00:00" });
    const rAutreTech = base({
      id: "2",
      technicien: "Altaj",
      date_debut: "2026-12-04T10:00:00",
    });
    const rSuivant = base({
      id: "3",
      client_nom: "Client Suivant",
      date_debut: "2026-12-04T13:30:00",
    });
    const res = prochainChantierTournee([r1, rAutreTech, rSuivant], r1);
    expect(res?.suivant.id).toBe("3");
    expect(res?.depuisTournee).toBe(false);
  });

  it("ignore les chantiers déjà terminés ou annulés", () => {
    const r1 = base({ id: "1", tournee_id: "t1", tournee_ordre: 1 });
    const r2 = base({
      id: "2",
      tournee_id: "t1",
      tournee_ordre: 2,
      termine_at: "2026-12-04T10:30:00",
      statut: "realise",
    });
    const r3 = base({ id: "3", tournee_id: "t1", tournee_ordre: 3 });
    const res = prochainChantierTournee([r1, r2, r3], r1);
    expect(res?.suivant.id).toBe("3");
  });
});

describe("detecterRetardChantier", () => {
  it("détecte un retard dès 15 minutes après l'heure prévue si non démarré", () => {
    const rdv = base({ date_debut: "2026-12-04T09:00:00" });
    expect(detecterRetardChantier(rdv, new Date("2026-12-04T09:10:00"))).toBeNull();
    expect(detecterRetardChantier(rdv, new Date("2026-12-04T09:20:00"))).toEqual({
      minutesRetard: 20,
    });
  });

  it("ne signale aucun retard si le chantier est déjà démarré ou d'un autre jour", () => {
    const demarre = base({
      date_debut: "2026-12-04T09:00:00",
      demarre_at: "2026-12-04T09:05:00",
    });
    const hier = base({ date_debut: "2026-12-03T09:00:00" });
    expect(detecterRetardChantier(demarre, new Date("2026-12-04T10:00:00"))).toBeNull();
    expect(detecterRetardChantier(hier, new Date("2026-12-04T10:00:00"))).toBeNull();
  });
});

describe("estimerTrajetApproximatif", () => {
  it("retourne null si une coordonnée manque", () => {
    expect(estimerTrajetApproximatif(null, { lat: 47.2, lng: -1.5 })).toBeNull();
  });
});