import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { isRedirect } from "@tanstack/react-router";
import { Route as accueil } from "../routes/_authenticated/espace.index";
import { Route as ancienAccueil } from "../routes/_authenticated/espace.dashboard";

describe("Ouverture de l’espace professionnel", () => {
  for (const [chemin, route] of [["/espace", accueil], ["/espace/dashboard", ancienAccueil]] as const) {
    it(`${chemin} ouvre directement le Centre de contrôle sans retour vers l’ancien accueil`, () => {
      let redirection: unknown;
      try {
        route.options.beforeLoad!({} as never);
      } catch (error) {
        redirection = error;
      }
      expect(isRedirect(redirection)).toBe(true);
      if (!isRedirect(redirection)) throw new Error("Redirection absente");
      expect(redirection.options.to).toBe("/controle");
      expect(redirection.options.replace).toBe(true);
      expect(redirection.status).toBe(301);
    });
  }
  it("l’application installée démarre au Centre de contrôle", () => {
    const manifeste = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
    expect(manifeste.start_url).toBe("/controle");
  });
});
