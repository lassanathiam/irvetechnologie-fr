import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Alias de compatibilité: certaines anciennes URLs pointent vers /espace/dashboard.
 * On ouvre directement le Centre de contrôle sans écran intermédiaire.
 */
export const Route = createFileRoute("/_authenticated/espace/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/controle", replace: true, statusCode: 301 });
  },
  component: () => null,
});
