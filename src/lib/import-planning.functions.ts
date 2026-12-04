import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { patchImportPlanning, rapprochementPlanning } from "./import-planning";
import { telephoneClient } from "./telephone-client";

const texte = (max: number) => z.string().trim().max(max).nullable();
export const actualiserPlanningImport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    partenaire: z.string().trim().min(1).max(160),
    attendu: z.string().uuid().nullable(),
    nouveau: z.boolean().default(false),
    dossier_choisi: z.string().uuid().nullable().default(null),
    ligne: z.object({
      client_nom: z.string().trim().min(1).max(160), adresse: z.string().trim().max(300),
      client_telephone: texte(40), client_email: texte(255), cp_ville: texte(160),
      reseau_client: texte(160), designation: texte(200), numero_dossier: texte(160),
      notes: texte(4000), date_debut: texte(40), creneau_fin: texte(5),
      type: z.enum(["installation", "maintenance", "sav", "visite", "controle"]),
    }),
  }).parse(raw))
  .handler(async ({ data, context }) => {
    if (data.nouveau) return { action: "nouveau" as const };
    const { data: existants, error } = await context.supabase.from("rendezvous").select("*").limit(5000);
    if (error) throw new Error(error.message);
    const match = rapprochementPlanning(data.ligne, existants ?? [], data.partenaire, false, data.dossier_choisi);
    if (data.dossier_choisi && !match.correspondances.some((d) => d.id === data.dossier_choisi)) throw new Error("Le dossier choisi ne correspond plus à cette intervention. Relisez la liste avant de valider.");
    if (match.ambigu) throw new Error("Plusieurs dossiers de ce client sont ouverts : choisissez celui à actualiser ou créez une nouvelle intervention.");
    if ((match.dossier?.id ?? null) !== data.attendu) throw new Error("Le rapprochement a changé. Relisez le planning avant de valider.");
    if (!match.dossier) return { action: "nouveau" as const };
    const { data: avant, error: lecture } = await context.supabase.from("rendezvous").select("*").eq("id", match.dossier.id).single();
    if (lecture) throw new Error(lecture.message);
    const patch = patchImportPlanning(avant, { ...data.ligne, client_telephone: telephoneClient(data.ligne.client_telephone) });
    // Une adresse corrigée ne doit pas conserver un ancien point GPS.
    if ((patch["adresse"] && patch["adresse"] !== avant.adresse) || (patch["cp_ville"] && patch["cp_ville"] !== avant.cp_ville)) {
      Object.assign(patch, { lat: null, lng: null, distance_km: null, duree_trajet_min: null });
    }
    const { data: updated, error: ecriture } = await context.supabase.from("rendezvous").update(patch).eq("id", avant.id).eq("updated_at", avant.updated_at).select("id").maybeSingle();
    if (ecriture) throw new Error(ecriture.message);
    if (!updated) throw new Error("Ce dossier vient d’être modifié. Relisez le planning avant de réessayer.");
    return { action: "actualise" as const, id: avant.id };
  });