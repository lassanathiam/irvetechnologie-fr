import { describe, expect, it } from "bun:test";
import { submitSchema } from "./demande.functions";

const base = {
  nom: "Lassana Thiam",
  email: "lassana@exemple.fr",
  telephone: "0768084367",
};

describe("validation d'une demande de devis", () => {
  it("permet une demande sans distance, détails techniques ni photos", () => {
    const r = submitSchema.parse({ ...base, code_postal: "44522", distance_m: null });
    expect(r.distance_m).toBeNull();
    expect(r.type_demande).toBe("raccordement");
    expect(r.puissance).toBe(undefined);
  });
  it("accepte une adresse collée dans le champ code postal", () => {
    const r = submitSchema.parse({
      ...base,
      code_postal: "12 rue des Chênes, 44522 Mésanger",
    });
    expect(r.code_postal).toBe("44522");
  });

  it("accepte un code postal suivi de la ville", () => {
    const r = submitSchema.parse({ ...base, code_postal: "44522 Mésanger" });
    expect(r.code_postal).toBe("44522");
  });

  it("refuse un code postal vide", () => {
    let refuse = false;
    try {
      submitSchema.parse({ ...base, code_postal: "   " });
    } catch {
      refuse = true;
    }
    expect(refuse).toBe(true);
  });
});
