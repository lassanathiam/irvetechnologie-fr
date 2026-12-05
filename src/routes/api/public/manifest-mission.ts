import { createFileRoute } from "@tanstack/react-router";

/**
 * Manifeste d'installation propre à un lien terrain.
 *
 * Le manifeste global du site ouvre l'espace pro (/espace) : inutile pour un
 * technicien invité. Celui-ci démarre l'application installée directement sur
 * sa propre page de missions, avec son prénom comme nom d'application.
 *
 * URL publique (aucune donnée privée) : le jeton est déjà dans le lien du
 * technicien ; on ne renvoie que son prénom et les icônes de la marque.
 */
export const Route = createFileRoute("/api/public/manifest-mission")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("token") ?? "";
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
          return new Response("Not found", { status: 404 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: technicien } = await supabaseAdmin
          .from("mission_techniciens")
          .select("nom,actif")
          .eq("token", token)
          .maybeSingle();

        if (!technicien?.actif) return new Response("Not found", { status: 404 });

        const prenom = String(technicien.nom ?? "")
          .replace(/[^\p{L}\p{M}\s'-]/gu, "")
          .trim()
          .split(/\s+/)[0]
          .slice(0, 20);

        const nomApp = prenom ? `Mission ${prenom}` : "Mission chantier";

        return new Response(
          JSON.stringify({
            id: `/mission/${token}`,
            name: `${nomApp} — Borne de l'Ouest`,
            short_name: nomApp,
            description: `Tournées, photos, PV et retours de chantier de ${prenom || "l'équipe"} chez Borne de l'Ouest (IRVE Technologie).`,
            start_url: `/mission/${token}`,
            scope: "/mission/",
            display: "standalone",
            background_color: "#1f2a3d",
            theme_color: "#1f2a3d",
            lang: "fr-FR",
            dir: "ltr",
            icons: [
              { src: "/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
              { src: "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
              {
                src: "/app-icon-192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "maskable",
              },
              {
                src: "/app-icon-512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "maskable",
              },
            ],
          }),
          {
            headers: {
              "Content-Type": "application/manifest+json; charset=utf-8",
              "Cache-Control": "no-store",
              "X-Robots-Tag": "noindex, nofollow",
            },
          },
        );
      },
    },
  },
});
