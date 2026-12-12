import { describe, expect, it } from "bun:test";
import { fichierEchangeRecevable, saisieEchange } from "@/lib/echanges-sous-traitant";
import { envoyerEchange, fichierEchange } from "@/lib/echanges-sous-traitant.server";

describe("échanges libres avec le sous-traitant", () => {
  const base = { id: "11111111-1111-4111-8111-111111111111", sujet: "Documents à transmettre" };
  it("permet un sujet et un message sans chantier ni fichier", () => {
    expect(saisieEchange.safeParse({ ...base, message: "Bonjour au bureau" }).success).toBe(true);
  });
  it("permet un fichier sans message mais refuse un envoi vide", () => {
    expect(saisieEchange.safeParse({ ...base, fichier_nom: "document.pdf", data_url: "data:application/pdf;base64,JVBERg==" }).success).toBe(true);
    expect(saisieEchange.safeParse(base).success).toBe(false);
    expect(saisieEchange.safeParse({ ...base, sujet: " ", message: "Bonjour" }).success).toBe(false);
  });
  it("accepte les fichiers usuels sans autoriser les exécutables ni les pages web", () => {
    for (const ext of ["PDF", "docx", "xlsx", "csv", "txt", "odt", "zip", "jpg"]) expect(fichierEchangeRecevable(`document.${ext}`, 100)).toBe(true);
    for (const ext of ["exe", "js", "html", "svg"]) expect(fichierEchangeRecevable(`document.${ext}`, 100)).toBe(false);
    expect(fichierEchangeRecevable("document.pdf", 8 * 1024 * 1024 + 1)).toBe(false);
    expect(fichierEchangeRecevable("document.pdf", 0)).toBe(false);
  });
});

describe("confidentialité des sujets et fichiers", () => {
  const autreFil = "22222222-2222-4222-8222-222222222222";
  function dbAutrePartenaire() {
    return {
      from: () => {
        const filtres: Record<string, unknown> = {};
        const builder = {
          select: () => builder,
          eq: (cle: string, valeur: unknown) => { filtres[cle] = valeur; return builder; },
          maybeSingle: async () => ({ error: null, data: filtres["id"] === autreFil && (!filtres["partenaire_id"] || filtres["partenaire_id"] === "autre") ? { sujet: "Privé", fil_id: null, fichier_nom: "prive.txt", fichier_path: "prive.txt" } : null }),
        };
        return builder;
      },
    } as unknown as Parameters<typeof envoyerEchange>[0];
  }
  it("refuse de répondre au sujet d'un autre sous-traitant", async () => {
    const resultat = await envoyerEchange(dbAutrePartenaire(), "moi", "partenaire", saisieEchange.parse({ id: "11111111-1111-4111-8111-111111111111", fil_id: autreFil, sujet: "Copié", message: "Réponse" })).then(() => "aucune erreur", (e: unknown) => e instanceof Error ? e.message : "erreur inconnue");
    expect(resultat).toBe("Sujet non accessible.");
  });
  it("refuse le fichier d'un autre sous-traitant avant de produire un lien", async () => {
    const resultat = await fichierEchange(dbAutrePartenaire(), "moi", autreFil).then(() => "aucune erreur", (e: unknown) => e instanceof Error ? e.message : "erreur inconnue");
    expect(resultat).toBe("Fichier non accessible.");
  });
});