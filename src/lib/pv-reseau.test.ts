import { describe, it, expect } from "bun:test";
import { pvPourReseau, modelePourReseau, choisirModelePv } from "./rapport-modeles";

describe("PV selon le client du chantier", () => {
  const choix = [
    { id: '50five', actif: true, reseaux: ['50FIVE'] },
    { id: 'ensio', actif: true, reseaux: ['ENSIO'] },
  ];
  it('MOBILIZE ne reçoit aucun PV par défaut', () => expect(choisirModelePv(choix, 'MOBILIZE', null)).toBeNull());
  it('sans opérateur, aucun PV par défaut', () => expect(choisirModelePv(choix, null, null)).toBeNull());
  it('MOBILIZE permet le choix manuel ENSIO', () => expect(choisirModelePv(choix, 'MOBILIZE', null, 'ensio')?.id).toBe('ensio'));
  it('50FIVE impose son PV même si un autre est demandé', () => expect(choisirModelePv(choix, 'Fifty Five', null, 'ensio')?.id).toBe('50five'));
  it('BUMP ne propose pas de PV même avec un choix manuel', () => expect(choisirModelePv(choix, 'BUMP', null, 'ensio')).toBeNull());
  it('un modèle inactif enregistré reste celui du PV existant', () => {
    const ancien = { id: 'ancien', actif: false, reseaux: [] };
    expect(choisirModelePv(choix, '50FIVE', ancien)?.id).toBe('ancien');
  });
  it('un choix enregistré pour un opérateur inconnu est conservé', () => expect(choisirModelePv(choix, 'MOBILIZE', choix[1]??null)?.id).toBe('ensio'));
  it('un identifiant inexistant ne sélectionne aucun PV', () => expect(choisirModelePv(choix, 'MOBILIZE', null, 'inconnu')).toBeNull());
  it("50FIVE → PV 50FIVE", () => expect(pvPourReseau("50FIVE")).toEqual({ kind: "pv", cle: "50FIVE" }));
  it("TIME2PLUG → PV Time2plug", () => expect(pvPourReseau("Time2plug")).toEqual({ kind: "pv", cle: "TIME2PLUG" }));
  it("CAP'BORNES → PV ENSIO", () => expect(pvPourReseau("CAP BORNES")).toEqual({ kind: "pv", cle: "ENSIO" }));
  it("AMARA → PV ENSIO", () => expect(pvPourReseau("AMARA")).toEqual({ kind: "pv", cle: "ENSIO" }));
  it("BUMP → Kizéo", () => expect(pvPourReseau("BUMP")).toEqual({ kind: "crm", outil: "Kizéo" }));
  it("DKV → PV ENSIO", () => expect(pvPourReseau("DKV")).toEqual({ kind: "pv", cle: "ENSIO" }));
  it("Total → PV ENSIO pour toute nature d’intervention, jamais 50FIVE", () => {
      const modeles = [
        { id: "50five", actif: true, reseaux: ["50FIVE"] },
        { id: "ensio-inactif", actif: false, reseaux: ["ENSIO"] },
        { id: "ensio", actif: true, reseaux: ["ENSIO"] },
      ];
      // Le PV dépend du réseau, quelle que soit la nature de l'intervention.
      for (const reseau of ["Total", "TOTALENERGIES", "Total Energies", "TotalEnergies"]) {
        expect(pvPourReseau(reseau)).toEqual({ kind: "pv", cle: "ENSIO" });
        expect(modelePourReseau(modeles, reseau)?.id).toEqual("ensio");
      }
  });
  it("DKV sélectionne le modèle ENSIO actif", () => {
    const modeles = [
      { id: "inactif", actif: false, reseaux: ["ENSIO"] },
      { id: "50five", actif: true, reseaux: ["50FIVE"] },
      { id: "ensio", actif: true, reseaux: ["ENSIO"] },
    ];
    expect(modelePourReseau(modeles, "DKV Mobility")?.id).toEqual("ensio");
  });
});

import { valeursConformite } from "./rapport-modeles";
describe("PV pré-cochés conformes", () => {
  const st = (ids: string[]) => ({ titre: "", sections: [{ titre: "", champs: ids.map((id) => ({ id, label: id, type: "texte" as const })) }] });
  it("ENSIO : finale, acceptée, sans réserve", () =>
    expect(valeursConformite(st(["reception_finale", "prestation_acceptee", "reserves"]), "01/10/2026")).toEqual({ reception_finale: true, prestation_acceptee: "oui", reserves: "non" }));
  it("Time2plug : sans réserve à la date", () =>
    expect(valeursConformite(st(["reception_sans_reserve", "date_effet_sans_reserve"]), "01/10/2026")).toEqual({ reception_sans_reserve: true, date_effet_sans_reserve: "01/10/2026" }));
});

import { couplesSerrage, avecCouples } from "./rapport-checklist";
describe("couples de serrage", () => {
  it("6 mm² → 2,5 N·m borne", () => expect(couplesSerrage("3G6").couple_borne).toEqual("2,5"));
  it("10 mm² → 3 N·m protections", () => expect(couplesSerrage("5G10").couple_protections).toEqual("3"));
  it("ne remplace pas une saisie", () => expect(avecCouples({ couple_borne: "1,8" }).couple_borne).toEqual("1,8"));
});
