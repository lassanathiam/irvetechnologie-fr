import { expect, it } from "bun:test";
import { createElement } from "react";
import { render } from "@react-email/render";
import { template } from "./chantier-termine";

it("le seul retour de travaux détaille l’arrivée, les travaux et les téléchargements sans lien général", async () => {
  const html = await render(createElement(template.component, template.previewData));
  expect(html).toContain("Retour de travaux");
  expect(html).toContain("Arrivée sur site");
  expect(html).toContain("Détails des travaux réalisés");
  expect(html).toContain("Installation de la borne et raccordement");
  expect(html).toContain("Câble tiré dans la gaine existante");
  expect(html).toContain("Télécharger le dossier photos");
  expect(html).not.toContain("Ouvrir mon espace");
  expect(html).not.toContain("Vue d&#x27;ensemble de vos chantiers");
});
