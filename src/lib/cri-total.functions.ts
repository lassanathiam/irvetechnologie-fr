import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { CATEGORIES_TOTAL } from "./cri-total";
import { fusionnerSignatures } from "./signatures-pv";

const TOTAL = new Set<string>(CATEGORIES_TOTAL);

export const getCriTotal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { rdvId: string }) => z.object({ rdvId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const [rdvQ, criQ, photosQ] = await Promise.all([
      context.supabase.from("rendezvous")
        .select("id, client_nom, client_email, client_telephone, public_token, adresse, cp_ville, date_debut, termine_at, reseau_client, partenaire, phase_installation, puissance_borne, notes")
        .eq("id", data.rdvId).maybeSingle(),
      context.supabase.from("cri_total").select("*").eq("rendezvous_id", data.rdvId).maybeSingle(),
      context.supabase.from("rendezvous_photos").select("id, path, categorie, created_at")
        .eq("rendezvous_id", data.rdvId).order("created_at", { ascending: true }),
    ]);
    if (rdvQ.error) throw new Error("Chantier introuvable.");
    if (!rdvQ.data) throw new Error("Chantier introuvable ou accès refusé.");
    const toutes = photosQ.data ?? [];
    const liste = toutes;
    let urls: Record<string, string> = {};
    if (liste.length) {
      const { data: signed } = await context.supabase.storage.from("chantier-photos").createSignedUrls(liste.map((p) => p.path), 3600);
      urls = Object.fromEntries((signed ?? []).map((s, i) => [liste[i]!.id, s.signedUrl ?? ""]));
    }
    return {
      rdv: rdvQ.data,
      cri: criQ.data ?? null,
      photos: liste.filter((p) => TOTAL.has(p.categorie as string)).map((p) => ({ id: p.id, categorie: p.categorie as string, url: urls[p.id] ?? "" })),
      // Photos déjà prises dans le dossier du chantier (retour travaux, autres étapes), réutilisables dans le PV.
      dossier: (() => {
        const vus = new Set<string>();
        return [...liste].reverse().filter((p) => { if (vus.has(p.path)) return false; vus.add(p.path); return true; })
          .map((p) => ({ id: p.id, categorie: p.categorie as string, url: urls[p.id] ?? "" }));
      })(),
    };
  });

export const enregistrerCriTotal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { rdvId: string; valeurs: Record<string, string>; signature_technicien?: string | null; signature_client?: string | null }) =>
    z.object({
      rdvId: z.string().uuid(),
      valeurs: z.record(z.string().max(60), z.string().max(2000)),
      signature_technicien: z.string().max(400_000).nullable().optional(),
      signature_client: z.string().max(400_000).nullable().optional(),
    }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    // Une signature déjà enregistrée n'est jamais effacée, même après la fermeture du dossier.
    const { data: prev } = await context.supabase
      .from("cri_total")
      .select("signature_technicien, signature_client")
      .eq("rendezvous_id", data.rdvId)
      .maybeSingle();
    const { error } = await context.supabase.from("cri_total").upsert({
      rendezvous_id: data.rdvId,
      valeurs: data.valeurs,
      signature_technicien: fusionnerSignatures(prev, data, "").signature_technicien,
      signature_client: fusionnerSignatures(prev, data, "").signature_client,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("Enregistrement du compte-rendu impossible.");
    return { ok: true as const };
  });

/** Place une photo déjà présente dans le dossier du chantier dans une case du PV Total (sans la recopier). */
export const attribuerPhotoCri = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { rdvId: string; photoId: string; categorie: string }) =>
    z.object({ rdvId: z.string().uuid(), photoId: z.string().uuid(), categorie: z.string().refine((c) => TOTAL.has(c)) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: src } = await context.supabase.from("rendezvous_photos").select("path, rendezvous_id")
      .eq("id", data.photoId).eq("rendezvous_id", data.rdvId).maybeSingle();
    if (!src) throw new Error("Photo introuvable dans ce chantier.");
    const { data: deja } = await context.supabase.from("rendezvous_photos").select("id")
      .eq("rendezvous_id", data.rdvId).eq("path", src.path).eq("categorie", data.categorie).maybeSingle();
    if (deja) return { ok: true as const };
    const { error } = await context.supabase.from("rendezvous_photos")
      .insert({ rendezvous_id: data.rdvId, path: src.path, categorie: data.categorie, source: "equipe" });
    if (error) throw new Error("Impossible de placer la photo dans le PV.");
    return { ok: true as const };
  });

/** Consultation du seul PV Total désigné par le lien privé du chantier. */
export const getCriTotalPublic = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => z.object({ token: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rdv } = await supabaseAdmin.from("rendezvous")
      .select("id, client_nom, adresse, cp_ville, reseau_client, date_debut, termine_at")
      .eq("public_token", data.token).maybeSingle();
    if (!rdv) throw new Error("Rapport introuvable.");
    const { data: cri } = await supabaseAdmin.from("cri_total")
      .select("valeurs, signature_technicien, signature_client").eq("rendezvous_id", rdv.id).maybeSingle();
    if (!cri) throw new Error("Rapport introuvable.");
    const { data: photos } = await supabaseAdmin.from("rendezvous_photos")
      .select("path, categorie").eq("rendezvous_id", rdv.id).in("categorie", [...TOTAL]).order("created_at").limit(60);
    const paths = (photos ?? []).map((p) => p.path);
    const { data: signed } = paths.length
      ? await supabaseAdmin.storage.from("chantier-photos").createSignedUrls(paths, 3600) : { data: [] };
    return { rdv: { client_nom: rdv.client_nom, adresse: rdv.adresse, cp_ville: rdv.cp_ville, reseau_client: rdv.reseau_client },
      cri, dateCloture: new Date(rdv.termine_at ?? rdv.date_debut).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }),
      photos: (photos ?? []).map((p) => ({ categorie: p.categorie, url: signed?.find((s) => s.path === p.path)?.signedUrl ?? "" })),
    };
  });

export const envoyerLienCriTotal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ rdvId: z.string().uuid(), destinataire: z.string().trim().email().max(255) }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: rdv } = await context.supabase.from("rendezvous")
      .select("client_nom, adresse, cp_ville, public_token, partenaire, partenaire_id").eq("id", data.rdvId).maybeSingle();
    const { data: cri } = await context.supabase.from("cri_total").select("rendezvous_id").eq("rendezvous_id", data.rdvId).maybeSingle();
    if (!rdv || !cri) throw new Error("Rapport introuvable.");
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const { resoudreCopieEnsio } = await import("@/lib/copie-ensio.server");
    const copieEnsio = await resoudreCopieEnsio(context.supabase, data.destinataire, rdv.partenaire ?? "");
    const res = await sendTemplateEmail("rapport-donneur", data.destinataire, {
      copieEnsio, idempotencyKey: `pv-total-${data.rdvId}-${crypto.randomUUID()}`,
      templateData: { modele_nom: "PV TotalEnergies", donneur_ordre: rdv.partenaire ?? "", client_nom: rdv.client_nom,
        adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
        rapport_url: `https://irvetechnologie.fr/pv-total/${rdv.public_token}`, zip_url: null },
    });
    if (!res.sent) throw new Error("Email non envoyé : adresse bloquée ou service indisponible.");
    return { ok: true as const };
  });
