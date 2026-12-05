import { z } from "zod";

/** Stable stored keys shared by creation, updates and the partner overview. */
export const MATERIEL_STATUTS = ["en_cours", "envoye", "recupere_agence", "sur_place"] as const;
export const MATERIEL_LABELS: Record<(typeof MATERIEL_STATUTS)[number], string> = {
  en_cours: "Matériel en cours",
  envoye: "Envoyé chez le client",
  recupere_agence: "Récupéré à l’agence",
  sur_place: "Matériel sur place",
};
export const materielPartenaireSchema = z.enum(MATERIEL_STATUTS);