import { createFileRoute, redirect } from "@tanstack/react-router";

/** Ancien accueil conservé uniquement pour les liens et applications déjà installées. */
export const Route = createFileRoute("/_authenticated/espace/")({
  beforeLoad: () => {
    throw redirect({ to: "/controle", replace: true, statusCode: 301 });
  },
  component: () => null,
});
