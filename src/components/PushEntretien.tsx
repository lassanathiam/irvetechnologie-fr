import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { enregistrerAbonnementPush } from "@/lib/push.functions";
import { abonnementSiAutorise } from "@/lib/push-navigateur";

/** Sans affichage : à chaque ouverture de l'espace pro, répare l'abonnement d'un téléphone déjà autorisé. */
export function PushEntretien() {
  const enregistrer = useServerFn(enregistrerAbonnementPush);
  const ref = useRef(enregistrer);
  ref.current = enregistrer;
  useEffect(() => {
    abonnementSiAutorise()
      .then((sub) => (sub ? ref.current({ data: sub }) : undefined))
      .catch(() => undefined);
  }, []);
  return null;
}
