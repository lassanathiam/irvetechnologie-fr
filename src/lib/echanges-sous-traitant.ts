import { z } from "zod";

export const FORMATS_ECHANGE = ["pdf", "png", "jpg", "jpeg", "webp", "doc", "docx", "xls", "xlsx", "csv", "txt", "odt", "ods", "zip"];
export const fichierEchangeRecevable = (nom: string, taille: number) => FORMATS_ECHANGE.includes(nom.split(".").pop()?.toLowerCase() ?? "") && taille > 0 && taille <= 8 * 1024 * 1024;
export const saisieEchange = z.object({
  id: z.string().uuid(), fil_id: z.string().uuid().nullable().default(null),
  sujet: z.string().trim().min(1).max(160), message: z.string().trim().max(5000).default(""),
  fichier_nom: z.string().trim().min(1).max(200).nullable().default(null),
  data_url: z.string().max(11_300_000).nullable().default(null),
}).refine((d) => Boolean(d.message || (d.fichier_nom && d.data_url)), "Écrivez un message ou joignez un fichier.");
export type SaisieEchange = z.infer<typeof saisieEchange>;