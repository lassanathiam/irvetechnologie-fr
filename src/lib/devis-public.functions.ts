import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  datePlanificationDepuisDevis,
  estNoteAutoDepuisDevis,
  extraireTechniqueBorneDepuisDevis,
} from "@/lib/devis-to-planning";

/**
 * Accès client au devis via un lien signé (jeton). Aucune authentification :
 * le jeton unique du devis fait office de clé. Lecture/écriture restreintes
 * au seul devis correspondant au jeton.
 */

const tokenSchema = z.object({ token: z.string().uuid() });

async function fallbackOwnerUserId(supabaseAdmin: any): Promise<string | null> {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin")
    .limit(1)
    .maybeSingle();
  return data?.user_id ?? null;
}

async function assurerRendezVousDepuisDevis(
  supabaseAdmin: any,
  devis: {
    id: string;
    numero: string;
    client_nom: string | null;
    client_email: string | null;
    client_telephone: string | null;
    client_adresse: string | null;
    client_cp_ville: string | null;
    objet: string | null;
    notes: string | null;
    total_ht: number | null;
    total_tva: number | null;
    date_expiration: string | null;
    created_by: string | null;
    rendezvous_id: string | null;
  },
) {
  if (devis.rendezvous_id) {
    const { data: rdv } = await supabaseAdmin
      .from("rendezvous")
      .select("id, notes, designation, puissance_borne")
      .eq("id", devis.rendezvous_id)
      .maybeSingle();
    const legacyNote = estNoteAutoDepuisDevis(rdv?.notes);
    if (legacyNote) {
      await supabaseAdmin
        .from("rendezvous")
        .update({
          notes: null,
          puissance_borne: null,
          phase_installation: null,
          type_pose: null,
          metrage_m: null,
          designation: null,
        })
        .eq("id", rdv.id);
    }
    if (!rdv?.designation || !rdv?.puissance_borne) {
      const { data: items } = await supabaseAdmin
        .from("devis_items")
        .select("libelle, description")
        .eq("devis_id", devis.id)
        .order("ordre", { ascending: true });
      const technique = extraireTechniqueBorneDepuisDevis(items ?? []);
      await supabaseAdmin
        .from("rendezvous")
        .update({
          designation: rdv?.designation ?? technique.designation,
          puissance_borne: rdv?.puissance_borne ?? technique.puissance,
        })
        .eq("id", devis.rendezvous_id);
    }
    return devis.rendezvous_id;
  }

  const ownerUserId = devis.created_by ?? (await fallbackOwnerUserId(supabaseAdmin));
  if (!ownerUserId) return null;

  const { data: items } = await supabaseAdmin
    .from("devis_items")
    .select("libelle, description")
    .eq("devis_id", devis.id)
    .order("ordre", { ascending: true });
  const technique = extraireTechniqueBorneDepuisDevis(items ?? []);

  const totalHt = Number(devis.total_ht ?? 0);
  const totalTva = Number(devis.total_tva ?? 0);
  const tvaPct = totalHt > 0 ? Math.max(0, Math.min(30, Math.round((totalTva / totalHt) * 10000) / 100)) : 20;

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("rendezvous")
    .insert({
      user_id: ownerUserId,
      titre: `Devis ${devis.numero} accepté`,
      type: "installation",
      statut: "planifie",
      client_nom: devis.client_nom ?? "Client",
      client_telephone: devis.client_telephone ?? null,
      client_email: devis.client_email ?? null,
      adresse: devis.client_adresse?.trim() || "Adresse à confirmer",
      cp_ville: devis.client_cp_ville ?? null,
      date_debut: datePlanificationDepuisDevis(devis.date_expiration),
      duree_min: 120,
      notes: null,
      origine: "direct",
      partenaire: null,
      montant_ht: totalHt,
      tva_pct: tvaPct,
      statut_facturation: "a_facturer",
      designation: technique.designation,
      puissance_borne: technique.puissance,
      phase_installation: null,
      type_pose: null,
      metrage_m: null,
      date_a_confirmer: true,
    })
    .select("id")
    .single();
  if (insertError) return null;

  await supabaseAdmin.from("devis").update({ rendezvous_id: inserted.id }).eq("id", devis.id);
  return inserted.id as string;
}

export const getDevisPublic = createServerFn({ method: "GET" })
  .inputValidator((data: { token: string }) => tokenSchema.parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: devis, error } = await supabaseAdmin
      .from("devis")
      .select(
        "id, numero, date_emission, date_expiration, client_nom, client_email, client_telephone, client_adresse, client_cp_ville, objet, remise_pct, acompte_pct, conditions_paiement, notes, statut, signed_at, signature_client, signataire_nom, viewed_at, view_count",
      )
      .eq("public_token", data.token)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!devis) throw new Error("Ce lien de devis n'est plus valide.");

    const { data: items } = await supabaseAdmin
      .from("devis_items")
      .select("libelle, description, quantite, unite, prix_unitaire, tva")
      .eq("devis_id", devis.id)
      .order("ordre", { ascending: true });

    const now = new Date().toISOString();
    // L'ouverture par l'équipe connectée ne vaut jamais consultation du client.
    const { ouvertureClient } = await import("./consultation.server");
    if (await ouvertureClient()) await supabaseAdmin
      .from("devis")
      .update({
        viewed_at: devis.viewed_at ?? now,
        last_viewed_at: now,
        view_count: (devis.view_count ?? 0) + 1,
      })
      .eq("id", devis.id);

    return { devis, items: items ?? [] };
  });

export const signerDevisPublic = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    tokenSchema
      .extend({
        signataire_nom: z.string().trim().min(2).max(120),
        signature: z.string().startsWith("data:image/").max(400_000),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: devis, error } = await supabaseAdmin
      .from("devis")
      .select("id, numero, signed_at, client_nom, client_email, client_telephone, client_adresse, client_cp_ville, objet, notes, total_ht, total_tva, date_expiration, created_by, rendezvous_id")
      .eq("public_token", data.token)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!devis) throw new Error("Ce lien de devis n'est plus valide.");
    if (devis.signed_at) return { ok: true, already: true };

    const signedAt = new Date().toISOString();
    const { error: updateError } = await supabaseAdmin
      .from("devis")
      .update({
        signed_at: signedAt,
        signature_client: data.signature,
        signataire_nom: data.signataire_nom,
        statut: "accepte",
      })
      .eq("id", devis.id);
    if (updateError) throw new Error(updateError.message);
    await assurerRendezVousDepuisDevis(supabaseAdmin, devis);

    const { creerNotification } = await import("@/lib/notifications.server");
    await creerNotification(supabaseAdmin, {
      type: "devis_accepte",
      titre: `Devis ${devis.numero} accepté — ${devis.client_nom}`,
      message: `Signé par ${data.signataire_nom} le ${new Date(signedAt).toLocaleString("fr-FR")}${devis.objet ? ` · ${devis.objet}` : ""}`,
      lien: `/devis/${devis.id}`,
      montant: Number(devis.total_ht ?? 0) + Number(devis.total_tva ?? 0),
      meta: { devis_id: devis.id },
    });

    return { ok: true, already: false };
  });

export const accepterDevisPublic = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    tokenSchema
      .extend({
        signataire_nom: z.string().trim().min(2).max(120),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: devis, error } = await supabaseAdmin
      .from("devis")
      .select("id, numero, signed_at, client_nom, client_email, client_telephone, client_adresse, client_cp_ville, objet, notes, total_ht, total_tva, date_expiration, created_by, rendezvous_id")
      .eq("public_token", data.token)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!devis) throw new Error("Ce lien de devis n'est plus valide.");
    if (devis.signed_at) return { ok: true, already: true };

    const signedAt = new Date().toISOString();
    const { error: updateError } = await supabaseAdmin
      .from("devis")
      .update({
        signed_at: signedAt,
        signataire_nom: data.signataire_nom,
        statut: "accepte",
      })
      .eq("id", devis.id);
    if (updateError) throw new Error(updateError.message);
    await assurerRendezVousDepuisDevis(supabaseAdmin, devis);

    const { creerNotification } = await import("@/lib/notifications.server");
    await creerNotification(supabaseAdmin, {
      type: "devis_accepte",
      titre: `Devis ${devis.numero} accepté — ${devis.client_nom}`,
      message: `Signé par ${data.signataire_nom} le ${new Date(signedAt).toLocaleString("fr-FR")}${devis.objet ? ` · ${devis.objet}` : ""}`,
      lien: `/devis/${devis.id}`,
      montant: Number(devis.total_ht ?? 0) + Number(devis.total_tva ?? 0),
      meta: { devis_id: devis.id },
    });

    return { ok: true, already: false };
  });
