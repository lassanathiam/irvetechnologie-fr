import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { trajetDepuisBase } from "@/lib/geo";
import { responsablePartenaire } from "@/lib/responsable-partenaire";

/**
 * Espace partenaire : un lien secret par partenaire (ex. Pure Énergie).
 * Le partenaire saisit ses dossiers (client, adresse, montant, date ou
 * « rendez-vous à prendre ») et ne voit QUE ses propres dossiers.
 * Aucune authentification : le jeton du partenaire fait office de clé.
 */

const tokenSchema = z.object({
  token: z.string().uuid(),
  /** Session ouverte après saisie du code à 6 chiffres. */
  session: z.string().uuid().optional().nullable(),
});

/** Champ texte facultatif : chaîne vide enregistrée comme absente. */
const texteOptionnel = (max: number) =>
  z
    .preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().max(max).nullable(),
    )
    .default(null);

async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(query)}`,
      { headers: { accept: "application/json" }, signal: controller.signal },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const c = json.features?.[0]?.geometry?.coordinates;
    return c ? { lng: c[0], lat: c[1] } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/* ------------------------------- Côté équipe ------------------------------ */

import { RETENUE_DEFAUT_PCT, bicValide, ibanValide, listeIntervenants, normaliserBanque } from "./sous-traitance";
export const listPartenaires = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("partenaires")
      .select("id, nom, type, base_adresse, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom, contact_nom, telephone, token, actif, notes, couleur, email, email_copie, delai_paiement_jours, created_at, pin_defini_at, dernier_acces_at, acces_sans_code, suivi_bornes, retenue_pct, iban, bic, intervenants")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);

    const ids = (data ?? []).map((p) => p.id);
    const counts = new Map<string, number>();
    if (ids.length) {
      const { data: rows } = await context.supabase
        .from("rendezvous")
        .select("partenaire_id")
        .in("partenaire_id", ids)
        .limit(2000);
      for (const r of rows ?? []) {
        if (r.partenaire_id) counts.set(r.partenaire_id, (counts.get(r.partenaire_id) ?? 0) + 1);
      }
    }
    return (data ?? []).map((p) => ({ ...p, dossiers: counts.get(p.id) ?? 0 }));
  });

export const savePartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (raw: {
      id?: string | null;
      nom: string;
      actif?: boolean;
      notes?: string | null;
      couleur?: string | null;
      email?: string | null;
      email_copie?: string | null;
      delai_paiement_jours?: number | string | null;
      raison_sociale?: string | null;
      adresse?: string | null;
      cp_ville?: string | null;
      pays?: string | null;
      siret?: string | null;
      tva_intracom?: string | null;
      contact_nom?: string | null;
      telephone?: string | null;
      type?: "donneur_ordre" | "sous_traitant";
    }) =>
      z
        .object({
          id: z.string().uuid().optional().nullable(),
          nom: z.string().trim().min(2).max(160),
          actif: z.boolean().default(true),
          notes: z.string().trim().max(1000).optional().nullable(),
          couleur: z
            .string()
            .trim()
            .regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide")
            .default("#0284c7"),
          email: z
            .preprocess(
              (v) => (typeof v === "string" && v.trim() === "" ? null : v),
              z.string().trim().email("Adresse email invalide").max(255).nullable(),
            )
            .default(null),
          email_copie: z
            .preprocess(
              (v) => (typeof v === "string" && v.trim() === "" ? null : v),
              z.string().trim().email("Adresse email de copie invalide").max(255).nullable(),
            )
            .default(null),
          delai_paiement_jours: z
            .preprocess((v) => {
              if (v === null || v === undefined || v === "") return 30;
              const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
              return Number.isFinite(n) ? Math.round(n) : 30;
            }, z.number().int().min(0).max(365))
            .default(30),
          raison_sociale: texteOptionnel(200),
          adresse: texteOptionnel(240),
          cp_ville: texteOptionnel(120),
          pays: z
            .preprocess(
              (v) => (typeof v === "string" && v.trim() === "" ? "France" : v),
              z.string().trim().max(80),
            )
            .default("France"),
          siret: texteOptionnel(30),
          tva_intracom: texteOptionnel(30),
          contact_nom: texteOptionnel(160),
          telephone: texteOptionnel(40),
          type: z.enum(["donneur_ordre", "sous_traitant"]).default("donneur_ordre"),
        })
        .parse(raw),
  )
  .handler(async ({ data, context }) => {
    if (data.id) {
      const { error } = await context.supabase
        .from("partenaires")
        .update({
          nom: data.nom,
          actif: data.actif,
          notes: data.notes ?? null,
          couleur: data.couleur,
          email: data.email ?? null,
          email_copie: data.email_copie ?? null,
          delai_paiement_jours: data.delai_paiement_jours,
          raison_sociale: data.raison_sociale ?? null,
          adresse: data.adresse ?? null,
          cp_ville: data.cp_ville ?? null,
          pays: data.pays,
          siret: data.siret ?? null,
          tva_intracom: data.tva_intracom ?? null,
          contact_nom: data.contact_nom ?? null,
          telephone: data.telephone ?? null,
          type: data.type,
        })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { id: data.id };
    }
    const { data: row, error } = await context.supabase
      .from("partenaires")
      .insert({
        nom: data.nom,
        actif: data.actif,
        notes: data.notes ?? null,
        couleur: data.couleur,
        email: data.email ?? null,
        email_copie: data.email_copie ?? null,
        delai_paiement_jours: data.delai_paiement_jours,
        raison_sociale: data.raison_sociale ?? null,
        adresse: data.adresse ?? null,
        cp_ville: data.cp_ville ?? null,
        pays: data.pays,
        siret: data.siret ?? null,
        tva_intracom: data.tva_intracom ?? null,
        contact_nom: data.contact_nom ?? null,
        telephone: data.telephone ?? null,
        type: data.type,
        retenue_pct: data.type === "sous_traitant" ? RETENUE_DEFAUT_PCT : 0,
        owner_user_id: context.userId,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });


export const deletePartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("partenaires").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------- Code d'accès à 6 chiffres ------------------------ */

const PBKDF2_ITERATIONS = 90_000;
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pin: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as unknown as BufferSource, iterations },
    key,
    256,
  );
  return b64(new Uint8Array(bits));
}

async function hashPin(pin: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt)}$${await derive(pin, salt)}`;
}

async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number.parseInt(parts[1]!, 10);
  if (!Number.isFinite(iterations) || iterations < 1 || iterations > 100_000) return false;
  const attendu = parts[3]!;
  const obtenu = await derive(pin, fromB64(parts[2]!), iterations);
  if (obtenu.length !== attendu.length) return false;
  let diff = 0;
  for (let i = 0; i < obtenu.length; i++) diff |= obtenu.charCodeAt(i) ^ attendu.charCodeAt(i);
  return diff === 0;
}

const pinSchema = z.object({
  token: z.string().uuid(),
  pin: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Le code doit contenir exactement 6 chiffres."),
});

/* ----------------------------- Côté partenaire ---------------------------- */

/**
 * Charge le partenaire à partir de son lien.
 * Dès qu'un code à 6 chiffres est défini, une session valide est exigée.
 */
async function loadPartenaire(data: { token: string; session?: string | null }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: partenaire, error } = await supabaseAdmin
    .from("partenaires")
    .select("id, nom, raison_sociale, actif, owner_user_id, delai_paiement_jours, pin_hash, acces_sans_code, suivi_bornes, type, base_adresse, base_lat, base_lng")
    .eq("token", data.token)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!partenaire || !partenaire.actif) throw new Error("Ce lien de saisie n'est plus valide.");

  const { accesOuvert } = await import("./acces-partenaire");
  const acces_ouvert = accesOuvert(partenaire);
  // Avec ou sans code, l'espace ne s'ouvre qu'avec une session valide de ce partenaire.
  if (acces_ouvert) {
    if (!data.session) throw new Error("Code d'accès requis.");
    const { data: sess } = await supabaseAdmin
      .from("partenaire_sessions")
      .select("id, expires_at")
      .eq("token", data.session)
      .eq("partenaire_id", partenaire.id)
      .maybeSingle();
    if (!sess || new Date(sess.expires_at).getTime() < Date.now()) {
      throw new Error("Code d'accès requis.");
    }
  }
  return { partenaire: { ...partenaire, acces_ouvert }, supabaseAdmin };
}

async function ouvrirSession(partenaireId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  await supabaseAdmin
    .from("partenaire_sessions")
    .delete()
    .lt("expires_at", new Date().toISOString());
  const { data, error } = await supabaseAdmin
    .from("partenaire_sessions")
    .insert({ partenaire_id: partenaireId })
    .select("token, expires_at")
    .single();
  if (error) throw new Error(error.message);
  await supabaseAdmin
    .from("partenaires")
    .update({ dernier_acces_at: new Date().toISOString() })
    .eq("id", partenaireId);
  return { session: data.token as string, expires_at: data.expires_at as string };
}

/** État du lien : le code est-il déjà créé, la session est-elle encore valide ? */
export const getAccesPartenaire = createServerFn({ method: "GET" })
  .inputValidator((raw: { token: string; session?: string | null }) => tokenSchema.parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partenaire } = await supabaseAdmin
      .from("partenaires")
      .select("id, nom, actif, pin_hash, acces_sans_code")
      .eq("token", data.token)
      .maybeSingle();
    if (!partenaire || !partenaire.actif) throw new Error("Ce lien de saisie n'est plus valide.");

    let session_valide = false;
    if (data.session) {
      const { data: sess } = await supabaseAdmin
        .from("partenaire_sessions")
        .select("expires_at")
        .eq("token", data.session)
        .eq("partenaire_id", partenaire.id)
        .maybeSingle();
      session_valide = Boolean(sess && new Date(sess.expires_at).getTime() > Date.now());
    }
    // Accès sans code activé par l'équipe : le lien privé ouvre lui-même la session.
    const { accesSansCode } = await import("./acces-partenaire");
    const sans_code = accesSansCode(partenaire);
    const session_ouverte =
      sans_code && !session_valide ? (await ouvrirSession(partenaire.id)).session : null;
    return {
      nom: partenaire.nom,
      pin_defini: Boolean(partenaire.pin_hash),
      session_valide,
      sans_code,
      session_ouverte,
    };
  });

/** Première visite : le partenaire choisit lui-même son code à 6 chiffres. */
export const definirPinPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => pinSchema.parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partenaire } = await supabaseAdmin
      .from("partenaires")
      .select("id, actif, pin_hash")
      .eq("token", data.token)
      .maybeSingle();
    if (!partenaire || !partenaire.actif) throw new Error("Ce lien de saisie n'est plus valide.");
    if (partenaire.pin_hash) {
      throw new Error("Un code est déjà défini pour cet accès. Saisissez-le ou demandez une réinitialisation.");
    }
    if (/^(\d)\1{5}$/.test(data.pin) || data.pin === "123456") {
      throw new Error("Choisissez un code moins évident.");
    }
    const { error } = await supabaseAdmin
      .from("partenaires")
      .update({ pin_hash: await hashPin(data.pin), pin_defini_at: new Date().toISOString() })
      .eq("id", partenaire.id);
    if (error) throw new Error(error.message);
    return await ouvrirSession(partenaire.id);
  });

/** Visites suivantes : saisie du code à 6 chiffres. */
export const connexionPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => pinSchema.parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: partenaire } = await supabaseAdmin
      .from("partenaires")
      .select("id, actif, pin_hash")
      .eq("token", data.token)
      .maybeSingle();
    if (!partenaire || !partenaire.actif) throw new Error("Ce lien de saisie n'est plus valide.");
    if (!partenaire.pin_hash) throw new Error("Aucun code défini : créez votre code d'accès.");
    if (!(await verifyPin(data.pin, partenaire.pin_hash))) {
      throw new Error("Code incorrect.");
    }
    return await ouvrirSession(partenaire.id);
  });

/** Déconnexion depuis l'appareil du partenaire. */
export const deconnexionPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: { session: string }) =>
    z.object({ session: z.string().uuid() }).parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("partenaire_sessions").delete().eq("token", data.session);
    return { ok: true as const };
  });

/* --------- Côté équipe : réinitialisation du code et rotation du lien -------- */

/** Le partenaire a oublié son code : il en recrée un à sa prochaine visite. */
export const reinitialiserPinPartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("partenaires")
      .update({ pin_hash: null, pin_defini_at: null })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("partenaire_sessions").delete().eq("partenaire_id", data.id);
    return { ok: true as const };
  });

/** L'équipe choisit si le lien privé suffit, sans code à 6 chiffres. */
export const definirAccesSansCodePartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; sans_code: boolean }) =>
    z.object({ id: z.string().uuid(), sans_code: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("partenaires")
      .update({ acces_sans_code: data.sans_code })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error || !row) throw new Error("Modification de l'accès impossible.");
    if (!data.sans_code) {
      // Le code redevient obligatoire tout de suite sur tous les appareils.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("partenaire_sessions").delete().eq("partenaire_id", data.id);
    }
    return { ok: true as const };
  });

/** Retenue de l'entreprise et coordonnées bancaires d'un sous-traitant : réservées à l'équipe, jamais transmises ailleurs. */
export const definirReglementSousTraitant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; retenue_pct: number; iban: string; bic: string; intervenants: string[] }) =>
    z
      .object({
        id: z.string().uuid(),
        retenue_pct: z.number().min(0).max(90),
        iban: z.string().trim().max(60).transform(normaliserBanque).refine((v) => v === "" || ibanValide(v), "IBAN invalide."),
        bic: z.string().trim().max(20).transform(normaliserBanque).refine((v) => v === "" || bicValide(v), "BIC invalide."),
        intervenants: z.array(z.string().trim().min(1).max(80)).max(20),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("partenaires")
      // La base rattache ensuite d'elle-même à ce sous-traitant les chantiers confiés à ces personnes.
      .update({ retenue_pct: data.retenue_pct, iban: data.iban || null, bic: data.bic || null, intervenants: listeIntervenants(data.intervenants.join(",")) })
      .eq("id", data.id)
      .eq("type", "sous_traitant")
      .select("id")
      .maybeSingle();
    if (error || !row) throw new Error("Modification impossible.");
    return { ok: true };
  });

/** L'équipe choisit les donneurs d'ordre dont les bornes sont suivies par scan. */
export const definirSuiviBornesPartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; actif: boolean }) =>
    z.object({ id: z.string().uuid(), actif: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("partenaires")
      .update({ suivi_bornes: data.actif })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error || !row) throw new Error("Modification impossible.");
    return { ok: true as const };
  });

/** Fuite ou départ : nouveau lien, l'ancien devient inutilisable. */
export const regenererLienPartenaire = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await context.supabase
      .from("partenaires")
      .update({ token: crypto.randomUUID(), pin_hash: null, pin_defini_at: null })
      .eq("id", data.id)
      .select("token")
      .single();
    if (error) throw new Error(error.message);
    await supabaseAdmin.from("partenaire_sessions").delete().eq("partenaire_id", data.id);
    return { token: row.token as string };
  });

export const getEspacePartenaire = createServerFn({ method: "GET" })
  .inputValidator((data: { token: string; session?: string | null }) => tokenSchema.parse(data))
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);
    if (partenaire.type === "sous_traitant") {
      const { data: rows } = await supabaseAdmin
        .from("rendezvous")
        .select(
          "id, titre, designation, type, client_nom, client_telephone, adresse, cp_ville, lat, lng, date_debut, date_a_confirmer, statut, probleme, montant_sous_traitant_ht, notes, metrage_m, metrage_reel_m, puissance_borne, phase_installation, type_pose, nature_dossier, materiel_fourni, demarre_at, termine_at, retour_observations",
        )
        .eq("sous_traitant_id", partenaire.id)
        .eq("archive", false)
        .order("date_debut", { ascending: true })
        .limit(200);
      const base =
        partenaire.base_lat != null && partenaire.base_lng != null
          ? { lat: Number(partenaire.base_lat), lng: Number(partenaire.base_lng) }
          : null;
      return {
        nom: partenaire.nom,
        type: "sous_traitant" as const,
        suivi_bornes: false,
        base_adresse: partenaire.base_adresse ?? null,
        base,
        delai_paiement_jours: partenaire.delai_paiement_jours ?? 30,
        dossiers: [],
        missions: (rows ?? []).map((r) => ({
          ...r,
          trajet:
            base && r.lat != null && r.lng != null
              ? trajetDepuisBase(Number(r.lat), Number(r.lng), base)
              : null,
        })),
      };
    }
    const { data: dossiers } = await supabaseAdmin
      .from("rendezvous")
      .select(
        "id, interne_partenaire, titre, designation, reseau_client, mission_technicien_id, technicien, probleme, probleme_note, echec_motif, client_nom, client_telephone, client_email, type, creneau_fin, adresse, cp_ville, lat, lng, date_debut, date_a_confirmer, statut, montant_ht, notes, metrage_m, puissance_borne, phase_installation, type_pose, materiel_statut, materiel_maj_at, nature_dossier, materiel_fourni, demarre_at, termine_at, created_at, metrage_inclus_m, metrage_reel_m, retour_delestage, retour_observations, statut_facturation, echeance_paiement, montant_propose_ht, montant_propose_note, montant_propose_at, montant_valide_at",
      )
      .eq("partenaire_id", partenaire.id)
      .order("created_at", { ascending: false })
      .limit(200);
    const ids = [...new Set((dossiers ?? []).flatMap(d => d.mission_technicien_id ? [d.mission_technicien_id] : []))];
    const noms = [...new Set((dossiers ?? []).flatMap(d => !d.mission_technicien_id && d.technicien?.trim() ? [d.technicien.trim()] : []))];
    // Seulement les contacts des dossiers autorisés ; aucun jeton ni code technicien.
    const [parId, parNom] = await Promise.all([
      ids.length ? supabaseAdmin.from('mission_techniciens').select('id,nom,telephone,actif').in('id', ids) : Promise.resolve({ data: [] }),
      noms.length ? supabaseAdmin.from('mission_techniciens').select('id,nom,telephone,actif').in('nom', noms).eq('actif', true) : Promise.resolve({ data: [] }),
    ]);
    const contacts = [...(parId.data ?? []), ...(parNom.data ?? [])].filter((t, i, tous) => tous.findIndex(c => c.id === t.id) === i);
    return {
      nom: partenaire.nom,
      type: "donneur_ordre" as const,
      suivi_bornes: Boolean(partenaire.suivi_bornes),
      base_adresse: null as string | null,
      base: null as { lat: number; lng: number } | null,
      delai_paiement_jours: partenaire.delai_paiement_jours ?? 30,
      dossiers: (dossiers ?? []).map(d => {
        const { mission_technicien_id: _idPrive, ...publicDossier } = d;
        return { ...publicDossier, ...responsablePartenaire(d, contacts) };
      }),
      missions: [] as never[],
    };
  });

/** Suivi du matériel côté partenaire. */
export { MATERIEL_STATUTS, MATERIEL_LABELS } from "./materiel-partenaire";
import { materielPartenaireSchema } from "./materiel-partenaire";

const dossierSchema = tokenSchema.extend({
  client_nom: z.string().trim().min(2).max(160),
  client_telephone: z.string().trim().max(40).optional().nullable(),
  client_email: z.string().trim().max(255).optional().nullable(),
  adresse: z.string().trim().min(3).max(300),
  cp_ville: z.string().trim().max(160).optional().nullable(),
  designation: z.string().trim().max(200).optional().nullable(),
  metrage_m: z.preprocess((v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }, z.number().min(0).max(10000).nullable()).optional(),
  puissance_borne: z.enum(["3,7 kW", "7,4 kW", "11 kW", "22 kW", "À définir"]).optional().nullable(),
  phase_installation: z.enum(["Monophasé", "Triphasé", "À définir"]).optional().nullable(),
  type_pose: z.enum(["Intérieure", "Extérieure", "Sur pied", "À définir"]).optional().nullable(),
  /** Date/heure souhaitée ; vide = rendez-vous à prendre. */
  date_debut: z.string().trim().max(40).optional().nullable(),
  montant_ht: z
    .preprocess((v) => {
      if (v === null || v === undefined || v === "") return 0;
      const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
      return Number.isFinite(n) ? n : 0;
    }, z.number().min(0).max(1_000_000))
    .default(0),
  notes: z.string().trim().max(2000).optional().nullable(),
  materiel_statut: materielPartenaireSchema.default("en_cours"),
  nature_dossier: z.enum(["installation", "remplacement", "maintenance"]).optional().nullable(),
  /** Chantier réalisé par l'équipe du partenaire, hors facturation de l'entreprise. */
  interne: z.boolean().default(false),
  materiel_fourni: z
    .array(z.object({ libelle: z.string().trim().min(1).max(120), quantite: z.number().min(0).max(10000) }))
    .max(40)
    .default([]),
});

export const creerDossierPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => dossierSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);
    if (!partenaire.owner_user_id) {
      throw new Error("Ce lien n'est pas encore configuré. Contactez Borne de l'Ouest.");
    }

    const dateSaisie = data.date_debut ? new Date(data.date_debut) : null;
    const dateValide = dateSaisie && !Number.isNaN(dateSaisie.getTime()) ? dateSaisie : null;

    const geo = await geocode([data.adresse, data.cp_ville].filter(Boolean).join(" "));
    const trajet = geo ? trajetDepuisBase(geo.lat, geo.lng) : null;

    const { data: dossier, error } = await supabaseAdmin.from("rendezvous").insert({
      user_id: partenaire.owner_user_id,
      partenaire_id: partenaire.id,
      partenaire: partenaire.nom,
      origine: "sous_traitance",
      titre: data.designation?.trim() || `Intervention ${partenaire.nom}`,
      designation: data.designation ?? null,
      metrage_m: data.metrage_m ?? null,
      puissance_borne: data.puissance_borne ?? null,
      phase_installation: data.phase_installation ?? null,
      type_pose: data.type_pose ?? null,
      type: data.nature_dossier === "maintenance" ? "maintenance" : "installation",
      nature_dossier: data.nature_dossier ?? null,
      materiel_fourni: data.materiel_fourni,
      statut: "planifie",
      client_nom: data.client_nom,
      client_telephone: data.client_telephone ?? null,
      client_email: data.client_email ?? null,
      adresse: data.adresse,
      cp_ville: data.cp_ville ?? null,
      date_debut: (dateValide ?? new Date()).toISOString(),
      date_a_confirmer: !dateValide,
      duree_min: 120,
      montant_ht: data.interne ? 0 : data.montant_ht,
      interne_partenaire: data.interne,
      statut_facturation: "a_facturer",
      materiel_statut: data.materiel_statut,
      materiel_maj_at: new Date().toISOString(),
      notes: data.notes ?? null,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      distance_km: trajet?.distance_km ?? null,
      duree_trajet_min: trajet?.duree_trajet_min ?? null,
    }).select("id").single();
    if (error) throw new Error(error.message);
    // Le bureau est prévenu (et sonne) dès qu'un partenaire crée un dossier qui lui est confié.
    if (!data.interne) {
      const { creerNotification } = await import("./notifications.server");
      await creerNotification(supabaseAdmin, {
        type: "partenaire_dossier",
        titre: `${partenaire.nom} a créé le dossier ${data.client_nom}`,
        message: [data.adresse, data.cp_ville, dateValide ? `Rendez-vous : ${dateValide.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}` : "Date à confirmer"].filter(Boolean).join("\n"),
        lien: "/planning",
        meta: { rendezvous_id: dossier.id },
      });
    }
    return { ok: true, id: dossier.id, geocode: Boolean(geo) };
  });

/**
 * Modification d'un dossier par son partenaire ou son sous-traitant (type, adresse, rendez-vous, téléphone),
 * tant que les travaux ne sont pas engagés ; le bureau est prévenu de chaque changement.
 */
export const modifierChantierEspace = createServerFn({ method: "POST" })
  .inputValidator(async (raw: unknown) => {
    const { saisieModification } = await import("./modification-espace");
    return tokenSchema.extend({ id: z.string().uuid() }).and(saisieModification).parse(raw);
  })
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin: db } = await loadPartenaire(data);
    if (!data.session) throw new Error("Code d'accès requis.");
    const { changementsDossier, chantierModifiable, debutSaisi } = await import("./modification-espace");
    const { repriseApresNouvelleDate } = await import("./reprogrammation-chantier");
    const colonne = partenaire.type === "sous_traitant" ? "sous_traitant_id" : "partenaire_id";
    const { data: avant, error } = await db
      .from("rendezvous")
      .select("id, client_nom, type, adresse, cp_ville, date_debut, date_a_confirmer, statut, probleme, demarre_at, termine_at, statut_facturation, client_telephone")
      .eq("id", data.id)
      .eq(colonne, partenaire.id)
      .maybeSingle();
    if (error) throw new Error("Lecture impossible. Réessayez.");
    if (!avant) throw new Error("Dossier introuvable.");
    if (!chantierModifiable(avant)) throw new Error("Ce dossier est en cours, terminé ou facturé : contactez le bureau pour le modifier.");
    const changements = changementsDossier(avant, data);
    if (changements.length === 0) return { ok: true as const, changements: 0 };

    const debut = debutSaisi(data.date, data.heure);
    const adresseChangee = (avant.adresse ?? "").trim() !== data.adresse || (avant.cp_ville ?? "").trim() !== data.cp_ville;
    const geo = adresseChangee ? await geocode([data.adresse, data.cp_ville].filter(Boolean).join(" ")) : null;
    const trajet = geo ? trajetDepuisBase(geo.lat, geo.lng) : null;
    const maj = await db
      .from("rendezvous")
      .update({
        type: data.type,
        adresse: data.adresse,
        cp_ville: data.cp_ville || null,
        client_telephone: data.client_telephone || null,
        ...(debut ? { date_debut: debut, date_a_confirmer: false, ...repriseApresNouvelleDate(avant, debut) } : { date_a_confirmer: true }),
        ...(adresseChangee ? { lat: geo?.lat ?? null, lng: geo?.lng ?? null, distance_km: trajet?.distance_km ?? null, duree_trajet_min: trajet?.duree_trajet_min ?? null } : {}),
      })
      .eq("id", avant.id)
      .eq(colonne, partenaire.id);
    if (maj.error) throw new Error("Modification non enregistrée. Réessayez.");
    const { creerNotification } = await import("./notifications.server");
    await creerNotification(db, {
      type: "partenaire_dossier",
      titre: `${partenaire.nom} a modifié le dossier ${avant.client_nom}`,
      message: changements.join("\n"),
      lien: "/planning",
      meta: { rendezvous_id: avant.id },
    });
    return { ok: true as const, changements: changements.length };
  });

/* --------------------- Photos déposées par le partenaire -------------------- */

/** Catégories d'étude déposées par le partenaire. */
export const PHOTO_CATEGORIES = [
  "emplacement_borne",
  "cheminement_cable",
  "emplacement_tableau",
  "autre",
] as const;

export const PHOTO_CATEGORIES_LABELS: Record<(typeof PHOTO_CATEGORIES)[number], string> = {
  emplacement_borne: "Emplacement de la borne",
  cheminement_cable: "Cheminement du câble",
  emplacement_tableau: "Emplacement du tableau",
  autre: "Autre",
};

const photoSchema = tokenSchema.extend({
  rendezvous_id: z.string().uuid(),
  /** data:image/jpeg;base64,… — compressée dans le navigateur. */
  data_url: z.string().max(4_500_000),
  legende: z.string().trim().max(160).optional().nullable(),
  categorie: z.enum(PHOTO_CATEGORIES).default("autre"),
});

const MAX_PHOTOS_PAR_DOSSIER = 20;

function decodeDataUrl(dataUrl: string): { bytes: Uint8Array; contentType: string } {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new Error("Format d'image non supporté.");
  const contentType = match[1]!;
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.length > 3_500_000) throw new Error("Photo trop lourde.");
  return { bytes, contentType };
}

/** Le partenaire dépose une photo sur l'un de SES dossiers (jeton vérifié). */
export const uploadPhotoPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => photoSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);

    const { data: dossier } = await supabaseAdmin
      .from("rendezvous")
      .select("id")
      .eq("id", data.rendezvous_id)
      .or(`partenaire_id.eq.${partenaire.id},sous_traitant_id.eq.${partenaire.id}`)
      .maybeSingle();
    if (!dossier) throw new Error("Dossier introuvable.");

    const { count } = await supabaseAdmin
      .from("rendezvous_photos")
      .select("id", { count: "exact", head: true })
      .eq("rendezvous_id", data.rendezvous_id);
    if ((count ?? 0) >= MAX_PHOTOS_PAR_DOSSIER) {
      throw new Error("Nombre de photos maximum atteint pour ce dossier.");
    }

    const { bytes, contentType } = decodeDataUrl(data.data_url);
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const path = `${data.rendezvous_id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: upErr } = await supabaseAdmin.storage
      .from("chantier-photos")
      .upload(path, bytes, { contentType, upsert: false });
    if (upErr) throw new Error("Envoi de la photo impossible.");

    const { error: insErr } = await supabaseAdmin.from("rendezvous_photos").insert({
      rendezvous_id: data.rendezvous_id,
      path,
      source: "partenaire",
      categorie: data.categorie,
      legende: data.legende ?? null,
    });
    if (insErr) throw new Error("Enregistrement de la photo impossible.");

    return { ok: true as const, path };
  });

/** Nombre de photos déjà déposées par dossier (affichage côté partenaire). */
export const comptePhotosPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: { token: string; session?: string | null }) => tokenSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);
    const { data: dossiers } = await supabaseAdmin
      .from("rendezvous")
      .select("id")
      .or(`partenaire_id.eq.${partenaire.id},sous_traitant_id.eq.${partenaire.id}`)
      .limit(200);
    const ids = (dossiers ?? []).map((d) => d.id);
    const vide: Record<string, ComptePhotos> = {};
    if (!ids.length) return vide;
    const { data: photos } = await supabaseAdmin
      .from("rendezvous_photos")
      .select("rendezvous_id, categorie")
      .in("rendezvous_id", ids)
      .limit(2000);
    const compte: Record<string, ComptePhotos> = {};
    for (const p of photos ?? []) {
      const entree = (compte[p.rendezvous_id] ??= { total: 0, categories: {} });
      entree.total += 1;
      const cat = p.categorie ?? "autre";
      entree.categories[cat] = (entree.categories[cat] ?? 0) + 1;
    }
    return compte;
  });

export type ComptePhotos = { total: number; categories: Record<string, number> };

/** Le partenaire indique si le matériel est déjà envoyé ou encore en cours. */
export const majMaterielPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    tokenSchema
      .extend({
        rendezvous_id: z.string().uuid(),
        materiel_statut: materielPartenaireSchema,
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);
    const { data: dossier } = await supabaseAdmin
      .from("rendezvous")
      .select("id")
      .eq("id", data.rendezvous_id)
      .eq("partenaire_id", partenaire.id)
      .maybeSingle();
    if (!dossier) throw new Error("Dossier introuvable.");
    const { error } = await supabaseAdmin
      .from("rendezvous")
      .update({
        materiel_statut: data.materiel_statut,
        materiel_maj_at: new Date().toISOString(),
      })
      .eq("id", data.rendezvous_id);
    if (error) throw new Error("Mise à jour impossible.");
    return { ok: true as const, materiel_statut: data.materiel_statut };
  });

/* ------------- Valorisation : le partenaire propose un montant révisé ------------- */

const montantSchema = tokenSchema.extend({
  rendezvous_id: z.string().uuid(),
  montant_ht: z.preprocess((v) => {
    const n = typeof v === "number" ? v : Number(String(v ?? "").replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }, z.number().min(0).max(1_000_000)),
  note: z.string().trim().max(1000).optional().nullable(),
  par: z.string().trim().max(160).optional().nullable(),
});

/**
 * Après les travaux, le partenaire propose le montant valorisé de l'intervention.
 * Le montant n'entre dans les chiffres qu'après validation par l'équipe.
 */
export const proposerMontantPartenaire = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => montantSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);

    const { data: dossier } = await supabaseAdmin
      .from("rendezvous")
      .select("id, statut")
      .eq("id", data.rendezvous_id)
      .eq("partenaire_id", partenaire.id)
      .maybeSingle();
    if (!dossier) throw new Error("Dossier introuvable.");

    const { error } = await supabaseAdmin
      .from("rendezvous")
      .update({
        montant_propose_ht: data.montant_ht,
        montant_propose_note: data.note ?? null,
        montant_propose_at: new Date().toISOString(),
        montant_propose_par: data.par?.trim() || partenaire.nom,
        montant_valide_at: null,
      })
      .eq("id", data.rendezvous_id);
    if (error) throw new Error(error.message);

    const { creerNotification } = await import("@/lib/notifications.server");
    await creerNotification(supabaseAdmin, {
      type: "partenaire_montant",
      titre: `${partenaire.nom} propose un montant révisé`,
      message: data.note?.trim() || "À valider avant facturation.",
      lien: "/facturation",
      montant: data.montant_ht,
      meta: { rendezvous_id: data.rendezvous_id, partenaire_id: partenaire.id },
    });

    return { ok: true as const };
  });


/* --------------------------- Espace sous-traitant -------------------------- */

/** Le sous-traitant enregistre l'adresse de sa base (départ des trajets). */
export const definirBaseSousTraitant = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    tokenSchema.extend({ adresse: z.string().trim().min(5).max(300) }).parse(raw),
  )
  .handler(async ({ data }) => {
    const { partenaire, supabaseAdmin } = await loadPartenaire(data);
    if (partenaire.type !== "sous_traitant") throw new Error("Accès réservé aux sous-traitants.");
    const geo = await geocode(data.adresse);
    if (!geo) throw new Error("Adresse introuvable, précisez le code postal et la ville.");
    const { error } = await supabaseAdmin
      .from("partenaires")
      .update({ base_adresse: data.adresse, base_lat: geo.lat, base_lng: geo.lng })
      .eq("id", partenaire.id);
    if (error) throw new Error(error.message);
    // Recalcule les trajets des missions depuis la nouvelle base.
    const { data: rows } = await supabaseAdmin
      .from("rendezvous")
      .select("id, lat, lng")
      .eq("sous_traitant_id", partenaire.id)
      .limit(500);
    for (const r of rows ?? []) {
      if (r.lat == null || r.lng == null) continue;
      const t = trajetDepuisBase(Number(r.lat), Number(r.lng), geo);
      await supabaseAdmin.from("rendezvous").update(t).eq("id", r.id);
    }
    return { ok: true as const };
  });

/** Documents et transmissions du seul donneur d'ordre authentifié par son code. */
export const documentsPartenaire = createServerFn({ method: 'GET' })
 .inputValidator((raw: unknown) => tokenSchema.parse(raw))
 .handler(async ({ data }) => {
  const { partenaire, supabaseAdmin } = await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if (partenaire.type === 'sous_traitant') throw new Error('Espace réservé au donneur d’ordre.');
  const { documentsDuPartenaire, facturesDirectesDuPartenaire } = await import('./partenaire-documents.server');
  const [documents, transmissions, dossiers] = await Promise.all([
   Promise.all([documentsDuPartenaire(supabaseAdmin, partenaire), facturesDirectesDuPartenaire(supabaseAdmin, partenaire)])
    .then(([attaches, directes]) => [...attaches.map(a => ({ ...a, vente_directe: false as const })), ...directes]),
    supabaseAdmin.from('partenaire_transmissions').select('id,nature,nom,commentaire,rendezvous_id,statut,reponse,created_at,traite_at,mode_integration,interne_partenaire').eq('partenaire_id',partenaire.id).order('created_at',{ascending:false}).limit(200),
   supabaseAdmin.from('rendezvous').select('id,client_nom,adresse,cp_ville,date_debut,statut,archive').eq('partenaire_id',partenaire.id).order('date_debut',{ascending:false}).limit(5000),
  ]);
  if (transmissions.error || dossiers.error) throw new Error('Lecture des documents impossible.');
  const ids = (dossiers.data ?? []).map(d => d.id);
  const fiches = ids.length ? await supabaseAdmin.from('rendezvous_fiches').select('id,rendezvous_id,nom,created_at').in('rendezvous_id',ids).order('created_at',{ascending:false}).limit(500) : {data:[],error:null};
  if (fiches.error) throw new Error('Lecture des fiches impossible.');
  // Une fiche déposée par le partenaire porte le même identifiant que sa transmission : lui seul peut la retirer.
  const depots = await supabaseAdmin.from('partenaire_transmissions').select('id').eq('partenaire_id',partenaire.id).eq('nature','fiche').limit(2000);
  const deposees = new Set((depots.data ?? []).map(t => t.id));
  return { documents, transmissions: transmissions.data ?? [], fiches: (fiches.data ?? []).map(f => ({ ...f, supprimable: deposees.has(f.id) })), candidats: (dossiers.data ?? []).filter(d => !d.archive) };
 });

export const transmettreDocumentPartenaire = createServerFn({ method: 'POST' })
 .inputValidator((raw: unknown) => tokenSchema.extend({id:z.string().uuid(),mode_integration:z.enum(['equipe','direct']).default('equipe'),interne:z.boolean().default(false),nature:z.enum(['planning','fiche','commande']),nom:z.string().trim().min(1).max(200),data_url:z.string().max(11_300_000),commentaire:z.string().trim().max(2000).default(''),rendezvous_id:z.string().uuid().nullable()}).parse(raw))
 .handler(async ({ data }) => {
  const { partenaire, supabaseAdmin: db } = await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if (partenaire.type === 'sous_traitant') throw new Error('Espace réservé au donneur d’ordre.');
  const { choixTransmissionValide, notificationEquipeTransmission } = await import('./transmissions-partenaires');
  if (!choixTransmissionValide(data.nature, data.mode_integration, data.interne)) throw new Error(data.nature==='commande'?'Un bon de commande est toujours transmis à IRVE.':'Le planning interne concerne uniquement la création directe de rendez-vous.');
  let chantierInterne = false;
  if (data.rendezvous_id) {
   const r = await db.from('rendezvous').select('id,interne_partenaire').eq('id',data.rendezvous_id).eq('partenaire_id',partenaire.id).maybeSingle();
   if (r.error || !r.data) throw new Error('Chantier non accessible.');
   chantierInterne = r.data.interne_partenaire;
  }
  const { transmissionRecevable } = await import('./transmissions-partenaires');
  const match = data.data_url.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new Error('Fichier illisible.');
  const bin = atob(match[2]!);
  if (!transmissionRecevable(data.nature,data.nom,bin.length,data.rendezvous_id)) throw new Error('Choisissez un fichier PDF, Excel, CSV, texte ou image de 8 Mo maximum ; une fiche doit avoir un chantier.');
  const ext = data.nom.split('.').pop()!.toLowerCase();
  const mimes: Record<string,string> = {pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',xls:'application/vnd.ms-excel',ods:'application/vnd.oasis.opendocument.spreadsheet',csv:'text/csv',txt:'text/plain',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
  if (ext==='pdf' && !bin.startsWith('%PDF-') || ['xlsx','ods'].includes(ext) && !bin.startsWith('PK') || ext==='png' && !bin.startsWith('\x89PNG') || ['jpg','jpeg'].includes(ext) && !bin.startsWith('\xff\xd8') || ext==='webp' && !(bin.startsWith('RIFF') && bin.slice(8,12)==='WEBP')) throw new Error('Le contenu ne correspond pas au format du fichier.');
  const existe = await db.from('partenaire_transmissions').select('id').eq('id',data.id).eq('partenaire_id',partenaire.id).maybeSingle();
  if (existe.data) return {ok:true,id:data.id};
  const path = data.mode_integration==='direct' && data.nature==='fiche' ? `fiches/${data.rendezvous_id}/${data.id}.${ext}` : `partenaires/${partenaire.id}/transmissions/${data.id}.${ext}`;
  const bytes = Uint8Array.from(bin,c=>c.charCodeAt(0));
  const up = await db.storage.from('documents').upload(path,bytes,{contentType:mimes[ext]!,upsert:false});
  if (up.error) throw new Error('Envoi du fichier impossible. Réessayez.');
  const ins = await db.from('partenaire_transmissions').insert({id:data.id,partenaire_id:partenaire.id,nature:data.nature,nom:data.nom,path,mime:mimes[ext]!,commentaire:data.commentaire,rendezvous_id:data.rendezvous_id,mode_integration:data.mode_integration,interne_partenaire:data.interne});
  if (ins.error) { await db.storage.from('documents').remove([path]); throw new Error('Transmission non enregistrée.'); }
  if(data.mode_integration==='direct' && data.nature==='fiche' && data.rendezvous_id) {
   const fiche=await db.from('rendezvous_fiches').insert({id:data.id,rendezvous_id:data.rendezvous_id,nom:data.nom,path,mime:mimes[ext]!,resume:data.commentaire || null,created_by:partenaire.owner_user_id});
   if(fiche.error) throw new Error('Original reçu, mais rattachement de la fiche à vérifier par IRVE.');
   await db.from('partenaire_transmissions').update({statut:'traite',reponse:'Fiche rattachée par le partenaire ; aucune information du chantier modifiée.',traite_at:new Date().toISOString()}).eq('id',data.id);
  }
  if (notificationEquipeTransmission(data.interne || chantierInterne)) {
   const { creerNotification } = await import('./notifications.server');
   await creerNotification(db,{type:'partenaire_dossier',titre:`${partenaire.nom} : ${data.nature==='planning'?'planning':data.nature==='commande'?'bon de commande':'fiche technique'} reçu`,message:data.nom,lien:`/documents-recus/${data.id}`,meta:{transmission_id:data.id}});
  }
  return {ok:true,id:data.id};
 });

/** Dès le dépôt, le document confié à l'entreprise est lu automatiquement ; le partenaire ne reçoit aucun détail. */
export const lireDepotPartenaire = createServerFn({ method: 'POST' })
 .inputValidator((raw: unknown) => tokenSchema.extend({id:z.string().uuid(),texte:z.string().max(200_000).nullable().default(null)}).parse(raw))
 .handler(async ({ data }) => {
  const { partenaire, supabaseAdmin: db } = await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if (partenaire.type === 'sous_traitant') throw new Error('Espace réservé au donneur d’ordre.');
  const { lireDepot } = await import('./lecture-depot.server');
  const r = await lireDepot(db, data.id, { partenaireId: partenaire.id, texte: data.texte });
  return { lu: r.lu };
 });

export const lienDocumentPartenaire = createServerFn({ method:'GET' })
 .inputValidator((raw: unknown) => tokenSchema.extend({id:z.string().uuid(),nature:z.enum(['transmission','fiche']),afficher:z.boolean().optional()}).parse(raw))
 .handler(async ({data}) => {
  const {partenaire,supabaseAdmin:db} = await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if (partenaire.type === 'sous_traitant') throw new Error('Accès non autorisé.');
  let fichier: {path:string;nom:string}|null=null;
  if (data.nature==='transmission') {
   const q=await db.from('partenaire_transmissions').select('path,nom').eq('id',data.id).eq('partenaire_id',partenaire.id).maybeSingle(); fichier=q.data;
  } else {
   const q=await db.from('rendezvous_fiches').select('path,nom,rendezvous_id').eq('id',data.id).maybeSingle();
   if (q.data) {const r=await db.from('rendezvous').select('id').eq('id',q.data.rendezvous_id).eq('partenaire_id',partenaire.id).maybeSingle(); if(r.data) fichier=q.data;}
  }
  if(!fichier) throw new Error('Document non accessible.');
  // « afficher » : ouverture à l'écran dans un nouvel onglet, comme pour les techniciens ; sinon téléchargement.
  const q=data.afficher?await db.storage.from('documents').createSignedUrl(fichier.path,300):await db.storage.from('documents').createSignedUrl(fichier.path,60,{download:fichier.nom});
  if(q.error) throw new Error('Téléchargement impossible.'); return q.data.signedUrl;
 });

/** Création directe explicite : nouveaux dossiers uniquement, jamais de mise à jour de l'historique. */
export const creerPlanningPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({transmission_id:z.string().uuid(),lignes:z.array(z.object({id:z.string().uuid(),client_nom:z.string().trim().min(2).max(160),adresse:z.string().trim().min(3).max(300),cp_ville:z.string().trim().max(160).nullable(),client_telephone:z.string().trim().max(40).nullable(),client_email:z.string().email().nullable(),date_debut:z.string().datetime().nullable(),creneau_fin:z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).nullable().optional(),reseau_client:z.string().max(160).nullable(),designation:z.string().max(200).nullable(),numero_dossier:z.string().max(160).nullable(),notes:z.string().max(2000).nullable(),type:z.enum(['installation','maintenance','sav','visite','controle'])})).min(1).max(100)}).parse(raw))
 .handler(async ({data})=>{
  const {partenaire,supabaseAdmin:db}=await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if(partenaire.type==='sous_traitant') throw new Error('Accès non autorisé.');
  const t=await db.from('partenaire_transmissions').select('id,statut,nature,mode_integration,interne_partenaire').eq('id',data.transmission_id).eq('partenaire_id',partenaire.id).single();
  if(t.error || t.data.nature!=='planning' || t.data.mode_integration!=='direct') throw new Error('Planning non accessible pour la création directe.');
  if(t.data.statut==='traite') return {crees:0,existants:0,already:true};
  if(t.data.statut!=='en_attente') throw new Error('Cette transmission a déjà été traitée.');
  const q=await db.from('rendezvous').select('id,client_nom,adresse,client_telephone,user_id,interne_partenaire').eq('partenaire_id',partenaire.id).limit(5000);
  if(q.error) throw new Error('Lecture des dossiers impossible.');
  const auteurs=[...new Set((q.data??[]).map(r=>r.user_id).filter((id):id is string=>Boolean(id)))];
  const auteur=partenaire.owner_user_id ?? (auteurs.length===1?auteurs[0]:null);
  if(!auteur) throw new Error('La création directe n’est pas encore configurée pour ce partenaire. Choisissez « Laisser IRVE intégrer ».');
  const {estDoublon}=await import('./doublons-import');
  const {telephoneClient}=await import('./telephone-client');
  const existants=(q.data??[]).filter(r=>r.interne_partenaire===t.data.interne_partenaire);let crees=0,ignores=0;
  for(const l of data.lignes) {
   if(existants.some(r=>r.id===l.id || estDoublon(l,r))) {ignores++;continue;}
   const geo=await geocode([l.adresse,l.cp_ville].filter(Boolean).join(' '));
   const row={id:l.id,user_id:auteur,partenaire_id:partenaire.id,partenaire:partenaire.nom,origine:'sous_traitance',interne_partenaire:t.data.interne_partenaire,client_nom:l.client_nom,adresse:l.adresse,cp_ville:l.cp_ville,client_telephone:telephoneClient(l.client_telephone),client_email:l.client_email,date_debut:l.date_debut??new Date().toISOString(),date_a_confirmer:!l.date_debut,creneau_fin:l.creneau_fin??null,reseau_client:l.reseau_client,designation:l.designation,titre:l.designation??`Intervention ${partenaire.nom}`,type:l.type,notes:[l.numero_dossier?`Dossier : ${l.numero_dossier}`:null,l.notes].filter(Boolean).join('\n'),statut:'planifie',statut_facturation:'a_facturer',duree_min:120,montant_ht:0,lat:geo?.lat??null,lng:geo?.lng??null};
   const ins=await db.from('rendezvous').insert(row);if(ins.error) throw new Error(`${l.client_nom} : création impossible. Les dossiers déjà créés sont conservés ; réessayez sans doublon.`);
   existants.push({id:l.id,client_nom:l.client_nom,adresse:l.adresse,client_telephone:l.client_telephone,user_id:auteur,interne_partenaire:t.data.interne_partenaire});crees++;
  }
  const up=await db.from('partenaire_transmissions').update({statut:'traite',reponse:`${crees} rendez-vous ${t.data.interne_partenaire?'interne(s) importé(s)':'créé(s) par le partenaire'} ; ${ignores} dossier(s) existant(s) conservé(s) sans modification.`,traite_at:new Date().toISOString()}).eq('id',t.data.id).eq('statut','en_attente');
  if(up.error) throw new Error('Rendez-vous créés, mais suivi non actualisé.');
  if(!t.data.interne_partenaire) {const {creerNotification}=await import('./notifications.server');await creerNotification(db,{type:'partenaire_dossier',titre:`${partenaire.nom} : ${crees} rendez-vous créé(s)`,message:`${ignores} doublon(s) évité(s).`,lien:'/planning'});}
  return {crees,existants:ignores,already:false};
 });

export const demanderCorrectionPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({id:z.string().uuid(),nom:z.string().trim().min(2).max(120),commentaire:z.string().trim().min(3).max(2000)}).parse(raw))
 .handler(async ({data})=>{
  const {partenaire,supabaseAdmin:db}=await loadPartenaire(data);
  if (!partenaire.acces_ouvert || !data.session) throw new Error('Code d’accès requis.');
  if(partenaire.type==='sous_traitant') throw new Error('Accès non autorisé.');
  const {documentsDuPartenaire}=await import('./partenaire-documents.server');
  const docs=await documentsDuPartenaire(db,partenaire);const a=docs.find(a=>a.id===data.id);
  if(!a || ['accepte','facture','annule'].includes(a.statut)) throw new Error('Attachement non accessible ou déjà validé.');
  const texte=`${data.nom} : ${data.commentaire}`;
  const q=await db.from('attachements_travaux').update({demande_correction:texte,correction_demandee_at:new Date().toISOString()}).eq('id',a.id).not('statut','in','(accepte,facture,annule)');
  if(q.error) throw new Error('Demande de correction non enregistrée.');
  const {creerNotification}=await import('./notifications.server');
  await creerNotification(db,{type:'attachement_proposition',titre:`Correction demandée — ${a.numero}`,message:texte,lien:`/attachements/${a.id}`,meta:{attachement_id:a.id}});
  return {ok:true};
 });

/** Export en lecture seule d’un chantier travaillé ou problématique appartenant au partenaire connecté. */
export const dossierTerminePartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({rendezvous_id:z.string().uuid(),contenu:z.enum(['complet','attachements','factures']).optional()}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {dossierCompletPartenaire}=await import('./dossier-partenaire.server');
  return dossierCompletPartenaire(supabaseAdmin,partenaire,data.rendezvous_id,data.contenu);
 });

/** Consultation à l'écran des photos d'un chantier du partenaire connecté, sans téléchargement. */
export const photosDossierPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({rendezvous_id:z.string().uuid()}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {photosConsultablesPartenaire}=await import('./dossier-partenaire.server');
  return photosConsultablesPartenaire(supabaseAdmin,partenaire,data.rendezvous_id);
 });

/** Retrait d'une pièce déposée par le partenaire lui-même ; confirmation explicite obligatoire. */
export const supprimerPiecePartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({nature:z.enum(['photo','fiche']),id:z.string().uuid(),confirmer:z.literal(true)}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {retirerPieceDeposee}=await import('./dossier-partenaire.server');
  const r=await retirerPieceDeposee(supabaseAdmin,partenaire,data.nature,data.id);
  if(!r.interne) {
   const {creerNotification}=await import('./notifications.server');
   await creerNotification(supabaseAdmin,{type:'partenaire_dossier',titre:`${partenaire.nom} a retiré ${data.nature==='photo'?'une photo':'une fiche'} du dossier ${r.client}`,message:data.nature==='fiche'?r.nom:null,lien:'/planning',meta:{rendezvous_id:r.rendezvous_id}});
  }
  return {ok:true as const};
 });

export const notificationsPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {lireNotificationsPartenaire}=await import('./notifications-partenaire.server');
  return lireNotificationsPartenaire(supabaseAdmin,partenaire.id);
 });
export const lireNotificationPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({id:z.string().uuid()}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {marquerNotificationPartenaire}=await import('./notifications-partenaire.server');
  await marquerNotificationPartenaire(supabaseAdmin,partenaire.id,data.id);
  return {ok:true};
 });

/** Client hardware entrusted to the contractor: stock list and every move, always behind the private link and code. */
export const stockMaterielPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {stockPartenaire}=await import('./materiel-client.server');
  return stockPartenaire(supabaseAdmin,partenaire.id);
 });
export const actionMaterielPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({action:z.enum(['recevoir','remettre','reprendre','retour','supprimer','classer']),operateur:z.string().trim().max(60).nullable().optional(),code:z.string().trim().min(1).max(2000),designation:z.string().trim().max(120).nullable().optional(),technicien_id:z.string().uuid().nullable().optional(),motif:z.string().trim().max(200).nullable().optional()}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {actionStockPartenaire}=await import('./materiel-client.server');
  return actionStockPartenaire(supabaseAdmin,partenaire.id,{action:data.action,code:data.code,designation:data.designation,technicien_id:data.technicien_id,operateur:data.operateur,motif:data.motif});
 });
export const operateurMaterielPartenaire = createServerFn({method:'POST'})
 .inputValidator((raw:unknown)=>tokenSchema.extend({action:z.enum(['creer','supprimer']),nom:z.string().trim().min(1).max(60),prefixe:z.string().trim().max(20).nullable().optional()}).parse(raw))
 .handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(!partenaire.acces_ouvert || !data.session || partenaire.type==='sous_traitant') throw new Error('Accès partenaire requis.');
  const {gererOperateur}=await import('./materiel-client.server');
  return gererOperateur(supabaseAdmin,partenaire.id,{action:data.action,nom:data.nom,prefixe:data.prefixe});
 });

/* --------------------- Équipe propre du partenaire -------------------- */
export const equipePartenaire = createServerFn({method:'POST'}).inputValidator((raw:unknown)=>tokenSchema.parse(raw)).handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  const {equipeDuPartenaire}=await import('./equipe-partenaire.server');
  return equipeDuPartenaire(supabaseAdmin,partenaire.id);
});
export const gererEquipePartenaire = createServerFn({method:'POST'}).inputValidator((raw:unknown)=>tokenSchema.and(z.discriminatedUnion('action',[
  z.object({action:z.literal('inviter'),nom:z.string().trim().min(2).max(160),telephone:z.string().trim().max(40).nullable()}),
  z.object({action:z.enum(['revoquer','reactiver','nouveau_lien','supprimer']),id:z.string().uuid()}),
  z.object({action:z.literal('affecter'),rendezvous_id:z.string().uuid(),technicien_id:z.string().uuid().nullable()}),
])).parse(raw)).handler(async({data})=>{
  const {partenaire,supabaseAdmin}=await loadPartenaire(data);
  if(partenaire.type==='sous_traitant') throw new Error('Rubrique réservée aux donneurs d’ordre.');
  const equipe=await import('./equipe-partenaire.server');
  if(data.action==='inviter') await equipe.inviterTechnicienPartenaire(supabaseAdmin,partenaire.id,{nom:data.nom,telephone:data.telephone||null});
  else if(data.action==='affecter') await equipe.affecterChantierPartenaire(supabaseAdmin,partenaire.id,data.rendezvous_id,data.technicien_id);
  else await equipe.accesTechnicienPartenaire(supabaseAdmin,partenaire.id,data.id,data.action);
  return {ok:true};
});

/* ------------- Portail du sous-traitant : avancement, finances et pièces administratives ------------- */

export const echangesSousTraitant = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => tokenSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const { lireEchanges } = await import("./echanges-sous-traitant.server");
    return lireEchanges(db, partenaire.id);
  });

export const envoyerEchangeSousTraitant = createServerFn({ method: "POST" })
  .inputValidator(async (raw: unknown) => {
    const { saisieEchange } = await import("./echanges-sous-traitant");
    return { ...tokenSchema.parse(raw), ...saisieEchange.parse(raw) };
  })
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const { envoyerEchange } = await import("./echanges-sous-traitant.server");
    const resultat = await envoyerEchange(db, partenaire.id, "partenaire", data);
    const { creerNotification } = await import("./notifications.server");
    await creerNotification(db, { type: "partenaire_dossier", titre: `${partenaire.nom} : échange reçu`, message: data.sujet, lien: "/partenaires" });
    return resultat;
  });

export const fichierEchangeSousTraitant = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const { fichierEchange } = await import("./echanges-sous-traitant.server");
    return fichierEchange(db, partenaire.id, data.id);
  });

export const echangesSousTraitantEquipe = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ partenaire_id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { lireEchanges } = await import("./echanges-sous-traitant.server");
    return lireEchanges(context.supabase, data.partenaire_id);
  });

export const envoyerEchangeSousTraitantEquipe = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(async (raw: unknown) => {
    const { saisieEchange } = await import("./echanges-sous-traitant");
    return { ...z.object({ partenaire_id: z.string().uuid() }).parse(raw), ...saisieEchange.parse(raw) };
  })
  .handler(async ({ data, context }) => {
    const { envoyerEchange } = await import("./echanges-sous-traitant.server");
    return envoyerEchange(context.supabase, data.partenaire_id, "bureau", data);
  });

export const fichierEchangeSousTraitantEquipe = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ partenaire_id: z.string().uuid(), id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { fichierEchange } = await import("./echanges-sous-traitant.server");
    return fichierEchange(context.supabase, data.partenaire_id, data.id);
  });

const DOC_ST_COLONNES = "id, categorie, nom, expire_le, numero, montant_ht, rendezvous_ids, paye_at, created_at";
const CHANTIER_ST_COLONNES = "id, client_nom, client_telephone, adresse, cp_ville, date_debut, date_a_confirmer, statut, probleme, technicien, designation, type, nature_dossier, demarre_at, termine_at, montant_sous_traitant_ht, archive";

async function sousTraitantOuvert(data: { token: string; session?: string | null }) {
  const { partenaire, supabaseAdmin } = await loadPartenaire(data);
  if (partenaire.type !== "sous_traitant") throw new Error("Accès réservé aux sous-traitants.");
  if (!partenaire.acces_ouvert || !data.session) throw new Error("Code d’accès requis.");
  return { partenaire, db: supabaseAdmin };
}

/** Suivi du sous-traitant : ses chantiers (sa part uniquement, jamais le prix du donneur d'ordre) et ses pièces. */
export const gestionSousTraitant = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => tokenSchema.parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const [chantiers, documents, fiche] = await Promise.all([
      db.from("rendezvous").select(`${CHANTIER_ST_COLONNES}, retour_articles`).eq("sous_traitant_id", partenaire.id).order("date_debut", { ascending: false }).limit(2000),
      db.from("sous_traitant_documents").select(DOC_ST_COLONNES).eq("partenaire_id", partenaire.id).order("created_at", { ascending: false }).limit(500),
      db.from("partenaires").select("retenue_pct").eq("id", partenaire.id).maybeSingle(),
    ]);
    if (chantiers.error || documents.error || fiche.error) throw new Error("Lecture impossible. Réessayez.");
    const { normaliserArticlesRetour } = await import("./pre-attachement");
    const { montantsAttaches, partSousTraitant, partsArticles, rapprocherMontant } = await import("./sous-traitance");
    const { jalonsDossier, ligneDuChantier } = await import("./documents-sous-traitant");
    const { chargerSuivi } = await import("./suivi-chantiers.functions");
    const pct = Number(fiche.data?.retenue_pct ?? 0);
    const ids = new Set((chantiers.data ?? []).map((r) => r.id));
    // Seules les lignes de ses propres chantiers sont lues, et seuls des jalons oui/non en sortent.
    const suivi = (await chargerSuivi(db)).filter((l) => l.rdvId && ids.has(l.rdvId));
    // Montant attaché par le bureau : seule la part du sous-traitant en sort, jamais le prix du donneur d'ordre.
    const attaches = montantsAttaches(suivi);
    return {
      nom: partenaire.nom,
      base_adresse: partenaire.base_adresse ?? null,
      chantiers: (chantiers.data ?? []).map(({ retour_articles, ...r }) => {
        const saisie = partsArticles(normaliserArticlesRetour(retour_articles), pct);
        const attache = attaches.get(r.id);
        const rapproche = rapprocherMontant(r.montant_sous_traitant_ht == null ? null : Number(r.montant_sous_traitant_ht), saisie.articles.length ? saisie.total : null, attache ? partSousTraitant(attache, pct).part : null);
        return {
          ...r,
          montant_sous_traitant_ht: rapproche.montant,
          source_montant: rapproche.source,
          articles: saisie.articles,
          part_articles: saisie.articles.length ? saisie.total : null,
          ecart: rapproche.ecart,
          jalons: jalonsDossier(ligneDuChantier(r.id, suivi)),
        };
      }),
      documents: (documents.data ?? []).map((d) => ({ ...d, montant_ht: d.montant_ht == null ? null : Number(d.montant_ht) })),
    };
  });

/** Dépôt d'une pièce administrative ou d'une facture ; une facture ne couvre que des chantiers terminés non encore facturés. */
export const deposerDocumentSousTraitant = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    tokenSchema
      .extend({
        id: z.string().uuid(),
        categorie: z.enum(["kbis", "assurance", "urssaf", "rib", "facture", "autre"]),
        nom: z.string().trim().min(1).max(200),
        data_url: z.string().max(11_300_000),
        expire_le: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null),
        numero: z.string().trim().max(60).default(""),
        montant_ht: z.number().min(0).max(1_000_000).nullable().default(null),
        rendezvous_ids: z.array(z.string().uuid()).max(200).default([]),
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const { chantiersFacturables, documentRecevable, libelleCategorie } = await import("./documents-sous-traitant");
    const existe = await db.from("sous_traitant_documents").select("id").eq("id", data.id).eq("partenaire_id", partenaire.id).maybeSingle();
    if (existe.data) return { ok: true as const };
    const match = data.data_url.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error("Fichier illisible.");
    const bin = atob(match[2]!);
    if (!documentRecevable(data.nom, bin.length)) throw new Error("Choisissez un PDF ou une image de 8 Mo maximum.");
    const ext = data.nom.split(".").pop()!.toLowerCase();
    const mimes: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };
    if ((ext === "pdf" && !bin.startsWith("%PDF-")) || (ext === "png" && !bin.startsWith("\x89PNG")) || (["jpg", "jpeg"].includes(ext) && !bin.startsWith("\xff\xd8")) || (ext === "webp" && !(bin.startsWith("RIFF") && bin.slice(8, 12) === "WEBP")))
      throw new Error("Le contenu ne correspond pas au format du fichier.");
    const facture = data.categorie === "facture";
    if (facture) {
      if (!data.numero) throw new Error("Indiquez le numéro de la facture.");
      if (!data.rendezvous_ids.length) throw new Error("Cochez les chantiers que couvre cette facture.");
      const [ch, fa] = await Promise.all([
        db.from("rendezvous").select("id, statut, date_debut, demarre_at, termine_at, date_a_confirmer, probleme").eq("sous_traitant_id", partenaire.id).in("id", data.rendezvous_ids),
        db.from("sous_traitant_documents").select("id, numero, rendezvous_ids, paye_at").eq("partenaire_id", partenaire.id).eq("categorie", "facture"),
      ]);
      if (ch.error || fa.error) throw new Error("Vérification impossible. Réessayez.");
      const ok = new Set(chantiersFacturables(ch.data ?? [], fa.data ?? []).map((r) => r.id));
      if (data.rendezvous_ids.some((id) => !ok.has(id))) throw new Error("Un des chantiers cochés n’est pas terminé ou figure déjà sur une facture.");
    }
    const path = `partenaires/${partenaire.id}/administratif/${data.id}.${ext}`;
    const up = await db.storage.from("documents").upload(path, Uint8Array.from(bin, (c) => c.charCodeAt(0)), { contentType: mimes[ext]!, upsert: false });
    if (up.error) throw new Error("Envoi du fichier impossible. Réessayez.");
    const ins = await db.from("sous_traitant_documents").insert({
      id: data.id,
      partenaire_id: partenaire.id,
      categorie: data.categorie,
      nom: data.nom,
      path,
      mime: mimes[ext]!,
      expire_le: facture ? null : data.expire_le,
      numero: facture ? data.numero : null,
      montant_ht: facture ? data.montant_ht : null,
      rendezvous_ids: facture ? data.rendezvous_ids : [],
    });
    if (ins.error) {
      await db.storage.from("documents").remove([path]);
      throw new Error("Document non enregistré. Réessayez.");
    }
    const { creerNotification } = await import("./notifications.server");
    await creerNotification(db, {
      type: "partenaire_dossier",
      titre: `${partenaire.nom} : ${facture ? `facture ${data.numero} déposée` : `${libelleCategorie(data.categorie)} déposé`}`,
      message: data.nom,
      lien: "/partenaires",
      ...(facture && data.montant_ht != null ? { montant: data.montant_ht } : {}),
      meta: { document_sous_traitant_id: data.id },
    });
    return { ok: true as const };
  });

export const lienDocumentSousTraitant = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const doc = await db.from("sous_traitant_documents").select("path, nom").eq("id", data.id).eq("partenaire_id", partenaire.id).maybeSingle();
    if (!doc.data) throw new Error("Document non accessible.");
    const lien = await db.storage.from("documents").createSignedUrl(doc.data.path, 60, { download: doc.data.nom });
    if (lien.error) throw new Error("Téléchargement impossible.");
    return lien.data.signedUrl;
  });

/** Le sous-traitant retire une pièce déposée par erreur ; une facture déjà payée reste. */
export const supprimerDocumentSousTraitant = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => tokenSchema.extend({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data }) => {
    const { partenaire, db } = await sousTraitantOuvert(data);
    const doc = await db.from("sous_traitant_documents").select("path, paye_at").eq("id", data.id).eq("partenaire_id", partenaire.id).maybeSingle();
    if (!doc.data) throw new Error("Document non accessible.");
    if (doc.data.paye_at) throw new Error("Cette facture est payée : elle ne peut plus être retirée.");
    const del = await db.from("sous_traitant_documents").delete().eq("id", data.id).eq("partenaire_id", partenaire.id);
    if (del.error) throw new Error("Suppression impossible.");
    await db.storage.from("documents").remove([doc.data.path]);
    return { ok: true as const };
  });

/** Équipe : pièces et factures déposées par un sous-traitant, avec les chantiers de chaque facture. */
export const documentsSousTraitantEquipe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ partenaire_id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const docs = await context.supabase.from("sous_traitant_documents").select(DOC_ST_COLONNES).eq("partenaire_id", data.partenaire_id).order("created_at", { ascending: false }).limit(500);
    if (docs.error) throw new Error("Lecture impossible.");
    const ids = [...new Set((docs.data ?? []).flatMap((d) => d.rendezvous_ids))];
    const ch = ids.length ? await context.supabase.from("rendezvous").select("id, client_nom, cp_ville, montant_sous_traitant_ht, retour_articles").in("id", ids) : { data: [], error: null };
    if (ch.error) throw new Error("Lecture impossible.");
    const fiche = await context.supabase.from("partenaires").select("retenue_pct").eq("id", data.partenaire_id).maybeSingle();
    const { normaliserArticlesRetour } = await import("./pre-attachement");
    const { montantsAttaches, partSousTraitant, partsArticles, rapprocherMontant } = await import("./sous-traitance");
    const { chargerSuivi } = await import("./suivi-chantiers.functions");
    const pct = Number(fiche.data?.retenue_pct ?? 0);
    // Même montant que dans le portail du sous-traitant : sa part de l'attachement quand rien n'est saisi sur le chantier.
    const attaches = ids.length ? montantsAttaches(await chargerSuivi(context.supabase)) : new Map<string, number>();
    return {
      documents: (docs.data ?? []).map((d) => ({ ...d, montant_ht: d.montant_ht == null ? null : Number(d.montant_ht) })),
      chantiers: (ch.data ?? []).map(({ retour_articles, ...r }) => {
        const saisie = partsArticles(normaliserArticlesRetour(retour_articles), pct);
        const prevu = r.montant_sous_traitant_ht == null ? null : Number(r.montant_sous_traitant_ht);
        const attache = attaches.get(r.id);
        const rapproche = rapprocherMontant(prevu, saisie.articles.length ? saisie.total : null, attache ? partSousTraitant(attache, pct).part : null);
        return { ...r, montant_sous_traitant_ht: rapproche.montant, part_articles: saisie.articles.length ? saisie.total : null, ecart: rapproche.ecart };
      }),
    };
  });

export const lienDocumentSousTraitantEquipe = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const doc = await context.supabase.from("sous_traitant_documents").select("path").eq("id", data.id).maybeSingle();
    if (!doc.data) throw new Error("Document non accessible.");
    const lien = await context.supabase.storage.from("documents").createSignedUrl(doc.data.path, 300);
    if (lien.error) throw new Error("Ouverture impossible.");
    return lien.data.signedUrl;
  });

/** Équipe : la facture du sous-traitant est réglée (ou le règlement est annulé). */
export const reglerFactureSousTraitant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid(), payee: z.boolean() }).parse(raw))
  .handler(async ({ data, context }) => {
    const maj = await context.supabase.from("sous_traitant_documents").update({ paye_at: data.payee ? new Date().toISOString() : null }).eq("id", data.id).eq("categorie", "facture").select("id").maybeSingle();
    if (maj.error || !maj.data) throw new Error("Modification impossible.");
    return { ok: true as const };
  });
