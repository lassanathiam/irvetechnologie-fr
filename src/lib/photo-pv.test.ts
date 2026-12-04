import { describe, expect, it } from "bun:test";
import { photoPvObligatoire, verifierPhotoPv } from "./photo-pv";

function verificationAcceptee(reseau: string, photos: { categorie: string }[]): boolean {
  try { verifierPhotoPv("ENSIO", reseau, photos); return true; }
  catch { return false; }
}

describe("Photo PV facultative", () => {
  for (const reseau of ["CAP BORNES", "AMARA", "50FIVE", "TIME2PLUG"]) {
    it(`ne bloque pas la validation sans PV pour ENSIO / ${reseau}`, () => {
      expect(photoPvObligatoire("ENSIO", reseau)).toEqual(false);
      expect(verificationAcceptee(reseau, [])).toEqual(true);
      expect(verificationAcceptee(reseau, [{ categorie: "pv_signe" }])).toEqual(true);
    });
  }
  it("ne bloque pas NCO non plus", () => expect(photoPvObligatoire("NCO", "AMARA")).toEqual(false));
  it("exclut BUMP / Kizéo", () => expect(photoPvObligatoire("ENSIO", "BUMP")).toEqual(false));
  it("garde la photo du PV ENSIO facultative pour DKV", () => expect(photoPvObligatoire("ENSIO", "DKV")).toEqual(false));
  it("n'impose rien aux autres donneurs d'ordre", () => expect(photoPvObligatoire("50FIVE", "50FIVE")).toEqual(false));
  it("n'invente pas un PV sans réseau renseigné", () => expect(photoPvObligatoire("ENSIO", null)).toEqual(false));
});