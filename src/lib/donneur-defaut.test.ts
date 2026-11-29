import { describe, expect, it } from "bun:test";
import { DONNEUR_ORDRE_DEFAUT, donneurOrdreImport } from "./donneur-defaut";

describe("donneur d'ordre par défaut des imports", () => {
  it("utilise NCO quand le document n'indique aucun donneur", () => {
    expect(donneurOrdreImport(null)).toEqual("NCO");
    expect(donneurOrdreImport("   ")).toEqual("NCO");
    expect(DONNEUR_ORDRE_DEFAUT).toEqual("NCO");
  });
  it("conserve le donneur lu sur le document", () => {
    expect(donneurOrdreImport(" Charge Expert ")).toEqual("Charge Expert");
    expect(donneurOrdreImport("ENSIO")).toEqual("ENSIO");
  });
});
