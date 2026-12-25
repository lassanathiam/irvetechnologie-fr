import { describe, expect, it } from "bun:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { concerneEnsio, concerneIcr, copieDistincte } from "./copie-ensio";
import { resoudreCopieAttachement } from "./copie-ensio.server";

describe("copies documentaires ENSIO", () => {
  it("reconnaît les documents ENSIO par société ou destinataire", () => {
    expect(concerneEnsio("jerome.noel@ensio.eu")).toEqual(true);
    expect(concerneEnsio("compta@exemple.fr", "ENSIO SAS")).toEqual(true);
    expect(concerneEnsio("contacts@irvetechnologie.fr", "Rappel DKV")).toEqual(false);
  });
  it("ajoute Antoni sans le recevoir deux fois s'il est déjà destinataire", () => {
    expect(copieDistincte("jerome.noel@ensio.eu", "antoni.gallelli@ensio.eu")).toEqual("antoni.gallelli@ensio.eu");
    expect(copieDistincte("ANTONI.GALLELLI@ENSIO.EU", "antoni.gallelli@ensio.eu")).toEqual(null);
  });
});

describe("copies des attachements ICR", () => {
  function baseIcr(emailCopie: string | null) {
    const q = {
      select: () => q,
      eq: () => q,
      ilike: () => q,
      maybeSingle: async () => ({ data: { email_copie: emailCopie }, error: null }),
    };
    return { from: () => q } as unknown as SupabaseClient<Database>;
  }

  it("reconnaît ICR sans confondre un autre donneur d'ordre", () => {
    expect(concerneIcr("lucas@icrenergysystem.fr")).toEqual(true);
    expect(concerneIcr("lucas@exemple.fr", "ICR ENERGY SYSTEM")).toEqual(true);
    expect(concerneIcr("contact@exemple.fr", "AXIANS")).toEqual(false);
  });

  it("reprend Anaïs depuis la fiche ICR et ne la duplique pas si elle est destinataire", async () => {
    const db = baseIcr("anais@icrenergysystem.fr");
    expect(await resoudreCopieAttachement(db, "lucas@icrenergysystem.fr", "ICR ENERGY SYSTEM")).toEqual("anais@icrenergysystem.fr");
    expect(await resoudreCopieAttachement(db, "anais@icrenergysystem.fr", "ICR ENERGY SYSTEM")).toEqual(null);
  });
});
