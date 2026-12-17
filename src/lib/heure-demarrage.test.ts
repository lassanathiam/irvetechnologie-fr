import { expect, it } from "bun:test";
import { heureDemarrageSaisie } from "./heure-demarrage";

const maintenant = Date.parse("2026-12-17T10:30:00.000Z");
const messageErreur = (action: () => unknown) => {
  try { action(); return ""; } catch (error) { return error instanceof Error ? error.message : String(error); }
};

it("accepte l’heure réelle d’arrivée saisie après un oubli", () => {
  expect(heureDemarrageSaisie("2026-12-17T09:00:00.000Z", maintenant)).toBe("2026-12-17T09:00:00.000Z");
});

it("refuse une arrivée dans le futur", () => {
  expect(messageErreur(() => heureDemarrageSaisie("2026-12-17T11:00:00.000Z", maintenant))).toContain("futur");
});

it("refuse une arrivée après la fin des travaux", () => {
  expect(messageErreur(() => heureDemarrageSaisie("2026-12-17T10:00:00.000Z", maintenant, "2026-12-17T09:30:00.000Z"))).toContain("après la fin");
});

it("refuse une date invalide", () => {
  expect(messageErreur(() => heureDemarrageSaisie("pas une date", maintenant))).toContain("valides");
});
