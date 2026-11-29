/** Donneur d'ordre appliqué par défaut à tout document importé quand rien d'autre n'est indiqué. */
export const DONNEUR_ORDRE_DEFAUT = "ENSIO";

/** Donneur d'ordre d'un document importé : celui lu sur le document, sinon ENSIO. */
export function donneurOrdreImport(lu: string | null | undefined): string {
  const v = (lu ?? "").trim();
  return v || DONNEUR_ORDRE_DEFAUT;
}
