import { createFileRoute } from "@tanstack/react-router";
import { getRapportPublic } from "@/lib/rapports.functions";
import { RapportDocument } from "@/components/RapportDocument";

export const Route = createFileRoute("/rapport-intervention/$token")({
  head: () => ({ meta: [
    { title: "Votre rapport de fin de chantier — Borne de l’Ouest" },
    { name: "description", content: "Consultez votre rapport d’intervention IRVE et téléchargez son PDF." },
    { property: "og:title", content: "Votre rapport de fin de chantier — Borne de l’Ouest" },
    { property: "og:description", content: "Rapport de contrôle, mesures et signatures de votre installation." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ params }) => getRapportPublic({ data: { token: params.token } }),
  errorComponent: () => <p className="p-6 text-center">Ce lien de rapport est invalide ou indisponible.</p>,
  component: RapportPublic,
});
function RapportPublic() {
  const { rapport, photoUrls } = Route.useLoaderData();
  return <RapportDocument rapport={rapport} photoUrls={photoUrls} publicView />;
}