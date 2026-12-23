import { createFileRoute } from "@tanstack/react-router";
import { creerZip, type ZipEntry } from "@/lib/zip.server";
import { RETOUR_CATEGORIES_LABELS } from "@/lib/planning.functions";
import { limiteLienDossier, telechargeDepuisEnvoi } from "@/lib/lien-dossier";


const sansAccent = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

/**
 * Dossier photos complet d'un chantier, en un seul fichier ZIP.
 * Accès par le lien privé du chantier, valable 30 jours après la fin des travaux.
 */
export const Route = createFileRoute("/api/public/retour/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const splat = String((params as { _splat?: string })._splat ?? "");
        const token = splat.split("/")[0]?.replace(/\.zip$/i, "") ?? "";
        if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Not found", { status: 404 });
        // Une seule photo : <token>/photo/<numero a partir de 1>
        const photoMatch = splat.match(/^([0-9a-f-]{36})\/photo\/(\d+)$/i);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: rdv } = await supabaseAdmin
          .from("rendezvous")
          .select("id, client_nom, partenaire, statut, termine_at, archive_at, echec_at, date_debut, lien_dossier_renvoye_at, photos_zip_downloaded_at")
          .eq("public_token", token)
          .maybeSingle();
        if (!rdv) return new Response("Lien invalide", { status: 404 });

        const reference =
          rdv.termine_at ??
          rdv.archive_at ??
          rdv.echec_at ??
          (["termine", "realise"].includes(String(rdv.statut)) ? rdv.date_debut : null);
        if (!reference) return new Response("Dossier non disponible", { status: 404 });
        // La validité court à partir du dernier envoi (fin de chantier, archivage ou renvoi),
        // sinon un dossier renvoyé à la demande du client arriverait déjà expiré.
        const limite = limiteLienDossier(rdv);
        if (limite == null || Date.now() > limite) {
          return new Response("Ce lien de téléchargement a expiré. Demandez un nouvel envoi du dossier.", { status: 410 });
        }

        const { data: photos } = await supabaseAdmin
          .from("rendezvous_photos")
          .select("path, categorie, created_at")
          .eq("rendezvous_id", rdv.id)
          .order("created_at", { ascending: true })
          .limit(60);
        if (!photos?.length) return new Response("Aucune photo disponible", { status: 404 });

        if (photoMatch) {
          const numero = Number(photoMatch[2]);
          const photo = photos[numero - 1];
          if (!photo) return new Response("Not found", { status: 404 });
          const { data: file } = await supabaseAdmin.storage
            .from("chantier-photos")
            .download(photo.path);
          if (!file) return new Response("Not found", { status: 404 });
          const ext = photo.path.split(".").pop()?.toLowerCase() || "jpg";
          const contentType =
            ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
          return new Response(await file.arrayBuffer(), {
            headers: {
              "Content-Type": contentType,
              "Cache-Control": "private, max-age=3600",
            },
          });
        }


        const entries: ZipEntry[] = [];
        let index = 0;
        for (const photo of photos) {
          index += 1;
          const { data: file } = await supabaseAdmin.storage
            .from("chantier-photos")
            .download(photo.path);
          if (!file) continue;
          const ext = photo.path.split(".").pop()?.toLowerCase() || "jpg";
          const libelle = RETOUR_CATEGORIES_LABELS[photo.categorie] ?? photo.categorie;
          entries.push({
            name: `${String(index).padStart(2, "0")}-${sansAccent(libelle)}.${ext}`,
            bytes: new Uint8Array(await file.arrayBuffer()),
          });
        }
        if (!entries.length) return new Response("Aucune photo disponible", { status: 404 });

        const zip = creerZip(entries, new Date(reference));
        const nom = `photos-${sansAccent(rdv.client_nom)}-${new Date(reference)
          .toISOString()
          .slice(0, 10)}.zip`;

        // La copie reçue par l'entreprise porte « interne » : son ouverture ne vaut pas accusé du client.
        if (new URL(request.url).searchParams.get("interne") !== "1") {
          const premier = !telechargeDepuisEnvoi(rdv);
          await supabaseAdmin
            .from("rendezvous")
            .update({ photos_zip_downloaded_at: new Date().toISOString() })
            .eq("id", rdv.id);
          // Accusé de téléchargement : une seule alerte par envoi du lien.
          if (premier) {
            try {
              const { creerNotification } = await import("@/lib/notifications.server");
              await creerNotification(supabaseAdmin, {
                type: "photos_telechargees",
                titre: `Dossier téléchargé — ${rdv.client_nom}`,
                message: `Le dossier photos de ${rdv.client_nom}${rdv.partenaire ? ` (${rdv.partenaire})` : ""} vient d’être téléchargé par son lien.`,
                lien: "/planning",
                meta: { rendezvous_id: rdv.id },
              });
            } catch (e) {
              console.error("accusé de téléchargement", e);
            }
          }
        }

        return new Response(zip as unknown as BodyInit, {
          headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename="${nom}"`,
            "Cache-Control": "no-store",
          },
        });
      },
    },
  },
});
