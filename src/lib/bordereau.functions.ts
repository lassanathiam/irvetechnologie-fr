import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { BORDEREAU_AXIANS } from "@/lib/bordereau-axians";
import { coordonneesAttachement } from "@/lib/coordonnees-attachement";
import { chantierAAttacher } from "@/lib/etape-chantier";

/** Bordereau de prix : initialisé depuis les valeurs Axians, puis modifiable dans la plateforme. */
export const listBordereau = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const read = async () =>
      context.supabase
        .from("bordereau_prestations")
        .select("id, donneur_ordre, categorie, section, reference, libelle, unite, prix_unitaire, actif, ordre")
        .order("donneur_ordre")
        .order("ordre");

    let { data, error } = await read();
    if (error) throw new Error(error.message);
    if (!data?.some((l) => l.donneur_ordre === "axians")) {
      const seed = BORDEREAU_AXIANS.map((line, index) => ({
        donneur_ordre: "axians",
        categorie: line.categorie,
        section: line.section,
        libelle: line.libelle,
        unite: line.unite,
        prix_unitaire: line.prix_unitaire,
        ordre: index + 1,
      }));
      const inserted = await context.supabase.from("bordereau_prestations").insert(seed);
      if (inserted.error) throw new Error(inserted.error.message);
      const again = await read();
      if (again.error) throw new Error(again.error.message);
      data = again.data;
    }
    return data ?? [];
  });

export const updateBordereauLigne = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        prix_unitaire: z.number().min(0).max(1_000_000).optional(),
        libelle: z.string().trim().min(1).max(300).optional(),
        unite: z.string().trim().min(1).max(12).optional(),
        actif: z.boolean().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("bordereau_prestations").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createBordereauLigne = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        categorie: z.string().trim().min(1).max(120),
        section: z.string().trim().max(160).optional().nullable(),
        libelle: z.string().trim().min(1).max(300),
        unite: z.string().trim().min(1).max(12),
        prix_unitaire: z.number().min(0).max(1_000_000),
        donneur_ordre: z.enum(["axians", "ensio", "icr"]).optional().default("axians"),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("bordereau_prestations")
      .insert({ ...data, ordre: 9999 });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const DONNEURS_DEFAUT = [
  {
    nom: "AXIANS Maintenance Infra Ouest Nantes",
    raison_sociale: "AXIANS (VINCI Energies)",
    adresse: "14 rue des Clairières",
    cp_ville: "44640 Les Sorinières",
    adresse_livraison: "AXIANS MAINTENANCE INFRA OUEST NANTES\n14 rue des Clairières\n44640 Les Sorinières",
    numero_fournisseur: "11692633",
    charge_affaires_nom: "MARTIN JEREMI",
    charge_affaires_email: "jeremi.martin@axians.com",
    charge_affaires_telephone: "0765162842",
    delai_paiement_jours: 60,
    autoliquidation: true,
    notes: "Travaux fibre sous-traités — bordereau Bouygues Telecom.",
  },
  {
    nom: "INFRATEL SERVICES",
    raison_sociale: "INFRATEL SERVICES",
    adresse: "71 rue des Hautes Pâtures – Navarque A",
    cp_ville: "92000 Nanterre",
    adresse_livraison: "AXIANS MAINTENANCE INFRA OUEST NANTES\n14 rue des Clairières\n44640 Les Sorinières",
    numero_fournisseur: "11692633",
    charge_affaires_nom: "MARTIN JEREMI",
    charge_affaires_email: "jeremi.martin@axians.com",
    charge_affaires_telephone: "0765162842",
    delai_paiement_jours: 60,
    autoliquidation: true,
    notes: "Adresse de facturation des commandes Axians / Infratel.",
  },
];

export const listDonneurs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const read = async () => context.supabase.from("donneurs_ordre").select("*").order("nom");
    let { data, error } = await read();
    if (error) throw new Error(error.message);
    if (!data?.length) {
      const inserted = await context.supabase.from("donneurs_ordre").insert(DONNEURS_DEFAUT);
      if (inserted.error) throw new Error(inserted.error.message);
      const again = await read();
      if (again.error) throw new Error(again.error.message);
      data = again.data;
    }
    const { data: contacts, error: contactError } = await context.supabase.from("partenaires")
      .select("nom, contact_nom, email, telephone").eq("actif", true).eq("type", "donneur_ordre").ilike("nom", "%ensio%");
    if (contactError) throw new Error(contactError.message);
    const contact = contacts?.find((p) => p.nom.trim().toLowerCase() === "ensio");
    return (data ?? []).map((d) => coordonneesAttachement(d, contact));
  });

const donneurSchema = z.object({
  id: z.string().uuid().optional(),
  nom: z.string().trim().min(2).max(160),
  raison_sociale: z.string().trim().max(160).optional().nullable(),
  adresse: z.string().trim().max(300).optional().nullable(),
  cp_ville: z.string().trim().max(160).optional().nullable(),
  siret: z.string().trim().max(40).optional().nullable(),
  tva_intracom: z.string().trim().max(40).optional().nullable(),
  numero_fournisseur: z.string().trim().max(60).optional().nullable(),
  adresse_livraison: z.string().trim().max(400).optional().nullable(),
  charge_affaires_nom: z.string().trim().max(160).optional().nullable(),
  charge_affaires_email: z.string().trim().email().max(255).optional().nullable().or(z.literal("")),
  charge_affaires_telephone: z.string().trim().max(40).optional().nullable(),
  delai_paiement_jours: z.number().int().min(0).max(180),
  autoliquidation: z.boolean(),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const upsertDonneur = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => donneurSchema.parse(data))
  .handler(async ({ data, context }) => {
    const payload = { ...data, charge_affaires_email: data.charge_affaires_email || null };
    if (payload.id) {
      const { id, ...patch } = payload;
      const { error } = await context.supabase.from("donneurs_ordre").update(patch).eq("id", id);
      if (error) throw new Error(error.message);
      return { id };
    }
    const { id: _ignored, ...insert } = payload;
    const { data: row, error } = await context.supabase.from("donneurs_ordre").insert(insert).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id as string };
  });

/** Chantiers terminés sur une période pour un donneur d'ordre (attachement de la semaine). */
export const listChantiersPeriode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ du: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), au: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), motcle: z.string().trim().min(2).max(80) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("rendezvous")
      .select("id, interne_partenaire, type, maintenance_type, retour_articles, client_nom, reseau_client, adresse, cp_ville, date_debut, termine_at, montant_ht, puissance_borne, metrage_m, metrage_reel_m, metrage_inclus_m, retour_repartiteur, partenaire, designation, titre")
      .gte("date_debut", `${data.du}T00:00:00`)
      .lte("date_debut", `${data.au}T23:59:59`)
      .ilike("partenaire", `%${data.motcle}%`)
      .order("date_debut");
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

/** Chantiers d'un donneur d'ordre à regrouper : validés (toutes dates jusqu'à `au`) + programmés jusqu'à `au`, pas encore attachés. */
export const listChantiersAAttacher = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ au: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), motcle: z.string().trim().min(2).max(80).optional(), ids: z.array(z.string().uuid()).max(100).optional(), tous: z.boolean().optional() }).parse(data),
  )
  .handler(async ({ data, context }) => {
    let q = context.supabase
      .from("rendezvous")
      .select("id, type, maintenance_type, retour_articles, client_nom, reseau_client, adresse, cp_ville, date_debut, termine_at, chantier_valide, statut, montant_ht, puissance_borne, metrage_m, metrage_reel_m, metrage_inclus_m, retour_repartiteur, partenaire, origine, statut_facturation, passage_charge")
      .order("date_debut");
    if (data.ids?.length) q = q.in("id", data.ids);
    // Tous donneurs d'ordre : seulement les chantiers réellement terminés (choix du chantier sur une ligne).
    else if (data.tous) q = q.in("statut", ["termine", "realise"]).eq("archive", false);
    else { q = q.lte("date_debut", `${data.au ?? "2999-12-31"}T23:59:59`).ilike("partenaire", `%${data.motcle ?? "ensio"}%`); }
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const candidats = (rows ?? []).filter(chantierAAttacher);
    if (data.ids?.length) return candidats;
    const ids = candidats.map((r) => r.id);
    // Règle anti-doublon : un chantier déjà dans un attachement envoyé, accepté ou facturé n'est plus proposé.
    // Seuls les brouillons restent refaisables ; pour refaire un envoyé, l'annuler d'abord (libère ses chantiers).
    const deja = new Set<string>(); const anciens = new Map<string, { id: string; numero: string; statut: string }[]>();
    if (ids.length) {
      const { data: items } = await context.supabase
        .from("attachement_items")
        .select("rendezvous_id, attachements_travaux!inner(id, numero, statut, facture_id)")
        .in("rendezvous_id", ids);
      for (const it of (items ?? []) as any[]) {
        const a = it.attachements_travaux; if (!a || !it.rendezvous_id || a.statut === "annule") continue;
        if (a.facture_id || a.statut !== "brouillon") { deja.add(it.rendezvous_id); continue; }
        const l = anciens.get(it.rendezvous_id) ?? []; if (!l.some((x) => x.id === a.id)) l.push({ id: a.id, numero: a.numero, statut: a.statut }); anciens.set(it.rendezvous_id, l);
      }
    }
    // Attachements reliés directement au chantier (sans ligne) : même règle, hors TS.
    if (ids.length) {
      const { data: directs } = await context.supabase.from("attachements_travaux").select("id, numero, statut, facture_id, rendezvous_id, attachement_initial_id").in("rendezvous_id", ids);
      for (const a of (directs ?? []) as any[]) {
        if (!a.rendezvous_id || a.statut === "annule" || a.attachement_initial_id) continue;
        if (a.facture_id || a.statut !== "brouillon") { deja.add(a.rendezvous_id); continue; }
        const l = anciens.get(a.rendezvous_id) ?? []; if (!l.some((x) => x.id === a.id)) l.push({ id: a.id, numero: a.numero, statut: a.statut }); anciens.set(a.rendezvous_id, l);
      }
    }
    return candidats.filter((r) => !deja.has(r.id) && !/annul/i.test(r.statut ?? "")).map((r) => ({ ...r, anciens_attachements: anciens.get(r.id) ?? [] }));
  });
