import { describe, expect, it } from "bun:test";
import { COULEUR_CARTE_CATEGORIE, formeDuClient, formesParClient } from "./reperes-carte";
import { CATEGORIES_PLANNING, visibleCartePlanning } from "./pilotage-planning";

describe("repères de la carte du Planning", () => {
  it("chaque avancement a sa couleur : en cours violet, programmé bleu, clôturé vert, annulé gris, pause jaune", () => {
    expect(COULEUR_CARTE_CATEGORIE.en_cours).toBe("#8b5cf6");
    expect(COULEUR_CARTE_CATEGORIE.programmes).toBe("#2563eb");
    expect(COULEUR_CARTE_CATEGORIE.clotures).toBe("#059669");
    expect(COULEUR_CARTE_CATEGORIE.annules).toBe("#71717a");
    expect(COULEUR_CARTE_CATEGORIE.partiels).toBe("#f59e0b");
    const couleurs = CATEGORIES_PLANNING.map((c) => COULEUR_CARTE_CATEGORIE[c.id]);
    expect(new Set(couleurs).size).toBe(CATEGORIES_PLANNING.length);
  });
  it("le client principal garde le rond, chaque autre client a sa propre forme", () => {
    const formes = formesParClient(["ENSIO", "Ensio", "ENSIO", "ICR ENERGY SYSTEM", "PURENERGIES", "PURENERGIES", null]);
    expect(formeDuClient(formes, "ensio")).toBe("rond");
    expect(formeDuClient(formes, "PURENERGIES")).not.toBe("rond");
    expect(formeDuClient(formes, "ICR ENERGY SYSTEM")).not.toBe("rond");
    expect(new Set([...formes.values()].map((f) => f.forme)).size).toBe(formes.size);
  });
  it("un nouveau client prend la forme suivante sans déplacer celles des autres", () => {
    const anciennete = ["PURENERGIES", "ENSIO", "ICR ENERGY SYSTEM"];
    const avant = formesParClient(["ENSIO", "ENSIO", "ENSIO", "PURENERGIES", "PURENERGIES", "ICR ENERGY SYSTEM"], anciennete);
    const apres = formesParClient(["ENSIO", "ENSIO", "ENSIO", "PURENERGIES", "PURENERGIES", ...Array(3).fill("ICR ENERGY SYSTEM"), "NOUVEAU"], [...anciennete, "NOUVEAU"]);
    expect(formeDuClient(avant, "ENSIO")).toBe("rond");
    expect(formeDuClient(avant, "ICR ENERGY SYSTEM")).toBe("losange");
    for (const nom of anciennete) expect(formeDuClient(apres, nom)).toBe(formeDuClient(avant, nom));
    expect(formeDuClient(apres, "NOUVEAU")).toBe("hexagone");
    expect(formesParClient(["Ensio", "ENSIO", "ENSIO"]).get("ENSIO")?.nom).toBe("ENSIO");
  });
  it("les terminés, clôturés et annulés n'apparaissent sur la carte que si leur onglet est choisi", () => {
    expect(visibleCartePlanning({ statut: "annule" })).toBe(false);
    expect(visibleCartePlanning({ statut: "annule" }, "annules")).toBe(true);
    expect(visibleCartePlanning({ statut: "termine" }, "termines")).toBe(true);
    expect(visibleCartePlanning({ statut: "planifie", archive: true }, "clotures")).toBe(true);
    expect(visibleCartePlanning({ statut: "termine" }, "programmes")).toBe(false);
  });
});
