import { createFileRoute } from "@tanstack/react-router";
import { ProShell } from "@/components/ProShell";
import { TransmissionsPartenairesEquipe } from "@/components/TransmissionsPartenairesEquipe";

export const Route = createFileRoute("/_authenticated/documents-recus/")({
  head: () => ({
    meta: [
      { title: "Reçus des partenaires — Espace pro IRVE Technologie" },
      { name: "description", content: "Plannings, fiches techniques et bons de commande déposés par les partenaires, rangés par nature et à traiter." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: () => (
    <ProShell>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
        <header>
          <h1 className="font-display text-2xl font-bold">Reçus des partenaires</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Le chemin est toujours le même : le partenaire dépose depuis son espace, vous recevez une notification, et le document arrive ici dans sa case.
          </p>
        </header>
        <TransmissionsPartenairesEquipe />
      </div>
    </ProShell>
  ),
});
