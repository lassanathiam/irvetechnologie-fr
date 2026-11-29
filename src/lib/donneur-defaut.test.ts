import { describe, expect, it } from "bun:test";
import { DONNEUR_ORDRE_DEFAUT, donneurOrdreImport } from "./donneur-defaut";

describe("donneur d'ordre par défaut des imports", () => {
  it("utilise ENSIO quand le document n'indique aucun donneur", () => {
    expect(donneurOrdreImport(null)).toEqual("ENSIO");
    expect(donneurOrdreImport("   ")).toEqual("ENSIO");
    expect(DONNEUR_ORDRE_DEFAUT).toEqual("ENSIO");
  });

  it("conserve le donneur lu sur le document", () => {
    expect(donneurOrdreImport(" Charge Expert ")).toEqual("Charge Expert");
    expect(donneurOrdreImport("AXIANS")).toEqual("AXIANS");
  });
});
