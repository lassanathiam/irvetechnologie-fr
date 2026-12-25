import { z } from "zod";
import { htVersTtc, ttcVersHt } from "@/lib/tarification";

/** Ajustements locaux à un devis, jamais écrits dans le catalogue. */
export const ajustementsCatalogueSchema = z.object({
  tva_pct: z.number().finite().min(0).max(100).default(20),
  prix_ht: z.record(z.string().uuid(), z.number().finite().positive().max(1_000_000)).default({}),
  descriptif: z.string().trim().max(2000).default(""),
});

export function prixProposition(forfaitTtc: number | null, prixHt: number | undefined, tva: number) {
  const ht = prixHt ?? (forfaitTtc == null ? null : ttcVersHt(forfaitTtc));
  return ht == null ? null : htVersTtc(ht, tva);
}