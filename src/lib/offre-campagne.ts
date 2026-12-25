/**
 * Offres promotionnelles annoncées dans une publicité (module sûr côté navigateur).
 * La page d'arrivée rappelle l'offre uniquement au visiteur venu de la campagne
 * correspondante (paramètre utm_campaign du lien de l'annonce).
 * Les prix sont ceux confirmés par le gérant : aucun calcul ici.
 */

export interface OffreCampagne {
  titre: string;
  bornes: string;
  forfaits: { metrage: string; ttc: string; ht: string }[];
  inclus: string;
  zone: string;
}

/** Identifiant à placer dans le lien de l'annonce : ?utm_campaign=promo-mesanger */
export const CAMPAGNE_MESANGER = "promo-mesanger";

const OFFRES: Record<string, OffreCampagne> = {
  [CAMPAGNE_MESANGER]: {
    titre: "Offre borne posée, tout compris",
    bornes: "Schneider Charge ou Hager Witty, au choix",
    forfaits: [
      { metrage: "Jusqu'à 5 m de câble", ttc: "1 370,45 € TTC", ht: "1 299 € HT" },
      { metrage: "Jusqu'à 10 m de câble", ttc: "1 424,25 € TTC", ht: "1 350 € HT" },
    ],
    inclus: "Borne, protections électriques, câble, pose et mise en service inclus.",
    zone: "Installateur de Mésanger, partout en Loire-Atlantique (44) et Maine-et-Loire (49).",
  },
};

/** Offre à rappeler pour une campagne donnée ; null si le visiteur ne vient pas d'une annonce avec offre. */
export function offrePourCampagne(campagne: string | null | undefined): OffreCampagne | null {
  const cle = (campagne ?? "").trim().toLowerCase();
  if (!cle) return null;
  return OFFRES[cle] ?? null;
}
