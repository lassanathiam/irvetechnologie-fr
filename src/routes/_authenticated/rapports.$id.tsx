import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getRapport } from "@/lib/rapports.functions";
import { RapportDocument } from "@/components/RapportDocument";
import { RapportActions } from "@/components/RapportActions";

export const Route = createFileRoute("/_authenticated/rapports/$id")({
  head: () => ({ meta: [
    { title: "Rapport de fin de chantier — IRVE Technologie" },
    { name: "description", content: "Consulter, corriger et transmettre un rapport d’intervention IRVE." },
    { property: "og:title", content: "Rapport de fin de chantier — IRVE Technologie" },
    { property: "og:description", content: "Rapport d’intervention, points de contrôle et signatures." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: RapportDetail,
});
function RapportDetail() {
  const { id } = Route.useParams();
  const fetchRapport = useServerFn(getRapport);
  const { data, isLoading, error } = useQuery({ queryKey: ["rapport", id], queryFn: () => fetchRapport({ data: { id } }), retry: 1 });
  if (isLoading) return <p className="p-6">Chargement du rapport…</p>;
  if (error || !data) return <p className="p-6">Ce rapport est introuvable.</p>;
  return <RapportDocument rapport={data} actions={<RapportActions rapport={data} />} />;
}
