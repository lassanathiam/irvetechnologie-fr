import { describe, expect, it } from "bun:test";
import { CAMPAGNE_MESANGER, offrePourCampagne } from "./offre-campagne";

describe("offrePourCampagne", () => {
  it("rappelle les prix confirmés au visiteur venu de la publicité Mésanger", () => {
    const o = offrePourCampagne(CAMPAGNE_MESANGER);
    expect(o?.forfaits.map((f) => [f.ttc, f.ht])).toEqual([
      ["1 370,45 € TTC", "1 299 € HT"],
      ["1 424,25 € TTC", "1 350 € HT"],
    ]);
  });

  it("ne montre aucune offre aux autres visiteurs", () => {
    expect(offrePourCampagne(null)).toBeNull();
    expect(offrePourCampagne("")).toBeNull();
    expect(offrePourCampagne("bretagne-borne-maison")).toBeNull();
  });
});
