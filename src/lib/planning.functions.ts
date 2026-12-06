import { minutesTravaillees } from "@/lib/planning-terrain";
import { createServerFn } from "@tanstack/react-start";
import { estTotal, CATEGORIES_TOTAL, CATEGORIES_TOTAL_OBLIGATOIRES, CATEGORIES_TOTAL_OPTIONNELLES, LABELS_TOTAL } from "./cri-total";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { technicienByNom } from "@/lib/geo";
import { photoPvObligatoire, verifierPhotoPv } from "@/lib/photo-pv";
import { NATURES_INTERVENTION, type NatureIntervention } from "@/lib/chantier-intervention";
import { repriseApresNouvelleDate } from "@/lib/reprogrammation-chantier";

/** Trajet routier réel (réseau OSRM, autoroutes/péages compris). Jamais à vol d'oiseau. */
async function trajetDepuisBase(
  lat: number,
  lng: number,
  base: { lat: number; lng: number } = { lat: 47.235974, lng: -1.499838 },
): Promise<{ distance_km: number; duree_trajet_min: number } | null> {
  // Plusieurs serveurs routiers + nouvel essai : le serveur public est parfois saturé.
  const serveurs = [
    "https://router.project-osrm.org/route/v1/driving",
    "https://routing.openstreetmap.de/routed-car/route/v1/driving",
  ];
  for (let essai = 0; essai < 2; essai++) {
    for (const srv of serveurs) {
      try {
        const res = await fetch(`${srv}/${base.lng},${base.lat};${lng},${lat}?overview=false`, {
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) continue;
        const j = (await res.json()) as { code?: string; routes?: { distance: number; duration: number }[] };
        const r = j.code === "Ok" ? j.routes?.[0] : undefined;
        if (r) return { distance_km: Math.round(r.distance / 1000), duree_trajet_min: Math.round(r.duration / 60) };
      } catch {
        /* serveur suivant */
      }
    }
  }
  return null;
}

type SmsOutcome =
  | { status: "sent"; provider: "twilio"; to: string }
  | { status: "sent"; provider: "brevo"; to: string }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

type EmailOutcome =
  | { status: "sent"; provider: "lovable"; to: string }
  | { status: "sent"; provider: "brevo"; to: string }
  | { status: "skipped"; reason: string }
  | { status: "failed"; reason: string };

function getBrevoApiKey(): string | null {
  const candidates = [
    process.env["BREVO_API_KEY"],
    process.env["BREVO_API_V3_KEY"],
    process.env["BREVO_KEY"],
    process.env["BREVO_APIKEY"],
    process.env["BREVO_TOKEN"],
    process.env["APIBREVO"],
    process.env["APIMCPBREVO"],
  ];
  for (const c of candidates) {
    const v = c?.trim();
    if (v) return v;
  }
  return null;
}

/** Nombre tolérant : vide, texte invalide ou NaN → valeur par défaut. */
const num = (min: number, max: number, def: number) =>
  z.preprocess((v) => {
    if (v === null || v === undefined || v === "") return def;
    const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
    return Number.isFinite(n) ? n : def;
  }, z.number().min(min).max(max)).default(def);


/** États possibles d'un chantier, du programmé au terminé. */
/** Métrage de câble inclus dans le forfait selon le donneur d'ordre (bordereau ENSIO : 15 m). */
export function metrageInclusDefaut(partenaire?: string | null): number {
  void partenaire;
  return 15; // forfait câble de 15 m pour tous les donneurs d’ordre
}

export const STATUTS_CHANTIER = [
  "planifie",
  "confirme",
  "en_cours",
  "en_pause",
  "termine",
  "realise",
  "annule",
] as const;

const rdvSchema = z.object({
  titre: z.string().trim().min(1).max(160),
  type: z.enum(["visite", "installation", "maintenance", "sav", "controle"]),
  nature_dossier: z.enum(NATURES_INTERVENTION).optional().nullable(),
  statut: z.enum(STATUTS_CHANTIER).default("planifie"),

  client_nom: z.string().trim().min(1).max(160),
  reseau_client: z.string().trim().max(160).optional().nullable(),
  client_telephone: z.string().trim().max(40).optional().nullable(),
  client_email: z.string().trim().max(255).optional().nullable(),
  adresse: z.string().trim().min(3).max(300),
  cp_ville: z.string().trim().max(160).optional().nullable(),
  date_debut: z.string().min(10).max(40),
  duree_min: z.coerce.number().int().min(15).max(1440).default(120),
  creneau_fin: z.string().regex(/^[0-2]\d:[0-5]\d$/).optional().nullable().or(z.literal("").transform(() => null)),
  technicien: z.string().trim().max(160).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  demande_id: z.string().uuid().optional().nullable(),
  origine: z.enum(["direct", "sous_traitance"]).default("direct"),
  partenaire: z.string().trim().max(160).optional().nullable(),
  montant_ht: num(0, 1_000_000, 0),
  tva_pct: num(0, 30, 20),
  statut_facturation: z.enum(["a_facturer", "facture", "paye"]).default("a_facturer"),
  designation: z.string().trim().max(200).optional().nullable(),
  etiquettes: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  metrage_m: num(0, 10000, 0),
  puissance_borne: z.string().trim().max(40).optional().nullable(),
  phase_installation: z.string().trim().max(40).optional().nullable(),
  type_pose: z.string().trim().max(80).optional().nullable(),

});


export type RendezVousInput = z.input<typeof rdvSchema>;
export type DossierRendezVousInput = {
  creneau_fin?: string | null;
  reseau_client?: string | null;
  id: string;
  titre: string;
  type: "visite" | "installation" | "maintenance" | "sav" | "controle";
  nature_dossier?: NatureIntervention | null;
  statut: (typeof STATUTS_CHANTIER)[number];
  client_nom: string;
  client_telephone?: string | null;
  client_email?: string | null;
  adresse: string;
  cp_ville?: string | null;
  date_debut: string;
  duree_min?: number;
  technicien?: string | null;
  sous_traitant_id?: string | null;
  montant_sous_traitant_ht?: number | null;
  notes?: string | null;
  origine?: "direct" | "sous_traitance";
  partenaire?: string | null;
  montant_ht?: number;
  tva_pct?: number;
  statut_facturation?: "a_facturer" | "facture" | "paye";
  designation?: string | null;
  etiquettes?: string[];
  metrage_m?: number;
  retour_repartiteur?: boolean;
  puissance_borne?: string | null;
  phase_installation?: string | null;
  type_pose?: string | null;
};

function formatNumeroSms(numero: string | null | undefined): string | null {
  if (!numero) return null;
  const brut = numero.trim();
  if (!brut) return null;
  if (brut.startsWith("+")) {
    const keep = `+${brut.slice(1).replace(/[^\d]/g, "")}`;
    return keep.length > 7 ? keep : null;
  }
  const chiffres = brut.replace(/[^\d]/g, "");
  if (!chiffres) return null;
  if (chiffres.startsWith("00")) return `+${chiffres.slice(2)}`;
  if (chiffres.startsWith("221") && chiffres.length >= 11) return `+${chiffres}`;
  if (chiffres.length === 9) return `+221${chiffres}`;
  return chiffres.length > 7 ? `+${chiffres}` : null;
}

function messageSmsConfirmationRdv(rdv: {
  client_nom: string | null;
  date_debut: string;
  adresse: string | null;
  cp_ville: string | null;
  designation: string | null;
  titre: string | null;
}) {
  const dt = new Date(rdv.date_debut);
  const quand = Number.isNaN(dt.getTime())
    ? "date à confirmer"
    : dt.toLocaleString("fr-FR", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
  const objet = rdv.designation?.trim() || rdv.titre?.trim() || "intervention";
  const lieu = [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", ");
  return `IRVE Technologie: Bonjour ${rdv.client_nom ?? "client"}, votre rendez-vous est confirmé (${objet}) le ${quand}${lieu ? ` à ${lieu}` : ""}.`;
}

async function envoyerSmsRendezVousConfirmation(rdv: {
  client_telephone: string | null;
  client_nom: string | null;
  date_debut: string;
  adresse: string | null;
  cp_ville: string | null;
  designation: string | null;
  titre: string | null;
}): Promise<SmsOutcome> {
  const to = formatNumeroSms(rdv.client_telephone);
  if (!to) return { status: "skipped", reason: "Téléphone client manquant/invalide" };
  const message = messageSmsConfirmationRdv(rdv);

  const provider = (process.env["SMS_PROVIDER"] || "auto").trim().toLowerCase();

  const sendWithBrevo = async (): Promise<SmsOutcome> => {
    const apiKey = getBrevoApiKey();
    const sender = process.env["SMS_FROM"]?.trim();
    if (!apiKey || !sender) {
      return {
        status: "skipped",
        reason: "Configuration Brevo absente (clé API ou SMS_FROM manquant)",
      };
    }
    try {
      const res = await fetch("https://api.brevo.com/v3/transactionalSMS/sms", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender,
          recipient: to,
          content: message,
          type: "transactional",
        }),
      });
      if (!res.ok) {
        const details = (await res.text()).slice(0, 180);
        return { status: "failed", reason: `Échec Brevo (${res.status}) ${details}` };
      }
      return { status: "sent", provider: "brevo", to };
    } catch (error) {
      return {
        status: "failed",
        reason: error instanceof Error ? error.message : "Erreur SMS Brevo inconnue",
      };
    }
  };

  const sendWithTwilio = async (): Promise<SmsOutcome> => {
    const accountSid = process.env["SMS_TWILIO_ACCOUNT_SID"]?.trim();
    const authToken = process.env["SMS_TWILIO_AUTH_TOKEN"]?.trim();
    const from = process.env["SMS_FROM"]?.trim();
    if (!accountSid || !authToken || !from) {
      return { status: "skipped", reason: "Configuration Twilio absente" };
    }

    const body = new URLSearchParams({
      To: to,
      From: from,
      Body: message,
    });

    try {
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body,
        },
      );
      if (!res.ok) {
        const details = (await res.text()).slice(0, 180);
        return { status: "failed", reason: `Échec Twilio (${res.status}) ${details}` };
      }
      return { status: "sent", provider: "twilio", to };
    } catch (error) {
      return {
        status: "failed",
        reason: error instanceof Error ? error.message : "Erreur SMS Twilio inconnue",
      };
    }
  };

  if (provider === "brevo") return sendWithBrevo();
  if (provider === "twilio") return sendWithTwilio();
  const brevoAttempt = await sendWithBrevo();
  if (brevoAttempt.status === "sent" || brevoAttempt.status === "failed") return brevoAttempt;
  const twilioAttempt = await sendWithTwilio();
  if (twilioAttempt.status === "sent" || twilioAttempt.status === "failed") return twilioAttempt;
  return {
    status: "skipped",
    reason: "Aucun provider SMS configuré (Brevo ou Twilio).",
  }
}

async function envoyerEmailRendezVousConfirmation(rdv: {
  id: string;
  client_email: string | null;
  client_nom: string | null;
  date_debut: string;
  adresse: string | null;
  cp_ville: string | null;
  designation: string | null;
  titre: string | null;
}): Promise<EmailOutcome> {
  const email = rdv.client_email?.trim();
  if (!email) return { status: "skipped", reason: "Email client manquant" };

  const sendAvecBrevo = async (motif: string): Promise<EmailOutcome> => {
    const apiKey = getBrevoApiKey();
    const senderEmail = process.env["BREVO_SENDER_EMAIL"]?.trim() || "contacts@irvetechnologie.fr";
    const senderName = process.env["BREVO_SENDER_NAME"]?.trim() || "IRVE Technologies";
    if (!apiKey) {
      return {
        status: "failed",
        reason:
          `${motif} (clé Brevo manquante: BREVO_API_KEY` +
          " / BREVO_API_V3_KEY / BREVO_KEY / BREVO_APIKEY / BREVO_TOKEN)",
      };
    }

    const dt = new Date(rdv.date_debut);
    const quand = Number.isNaN(dt.getTime())
      ? "date à confirmer"
      : dt.toLocaleString("fr-FR", {
          weekday: "long",
          day: "2-digit",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        });
    const objet = rdv.designation || rdv.titre || "Intervention IRVE";
    const lieu = [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", ");
    const textContent = `Bonjour ${rdv.client_nom ?? "client"}, votre rendez-vous est confirmé.\n\nIntervention: ${objet}\nDate et heure: ${quand}\nAdresse: ${lieu || "à confirmer"}\n\nIRVE Technologies`;

    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          accept: "application/json",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email, name: rdv.client_nom ?? undefined }],
          subject: `Rendez-vous confirmé — ${rdv.client_nom ?? "client"}`,
          textContent,
          replyTo: { email: "contacts@irvetechnologie.fr", name: "IRVE Technologies" },
        }),
      });
      if (!res.ok) {
        const details = (await res.text()).slice(0, 200);
        return {
          status: "failed",
          reason: `${motif} + échec Brevo (${res.status}) ${details}`,
        };
      }
      return { status: "sent", provider: "brevo", to: email };
    } catch (error) {
      return {
        status: "failed",
        reason: `${motif} + erreur Brevo: ${error instanceof Error ? error.message : "inconnue"}`,
      };
    }
  };

  // Priorité au système d'e-mails intégré (domaine vérifié). Brevo n'est
  // utilisé qu'en secours : la clé disponible ici est une clé de passerelle,
  // refusée par api.brevo.com (401 « Key not found »).


  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await sendTemplateEmail("rdv-confirme", email, {
      idempotencyKey: `rdv-confirme-${rdv.id}-${rdv.date_debut}`,
      replyTo: "contacts@irvetechnologie.fr",
      templateData: {
        client_nom: rdv.client_nom ?? "Client",
        date_debut: rdv.date_debut,
        adresse: rdv.adresse,
        cp_ville: rdv.cp_ville,
        objet: rdv.designation || rdv.titre || "Intervention IRVE",
      },
    });
    if (!result.sent) {
      if (result.reason === "email_not_configured") {
        return sendAvecBrevo("LOVABLE_API_KEY absente");
      }
      return {
        status: "skipped",
        reason: "Destinataire en suppression email",
      };
    }
    return { status: "sent", provider: "lovable", to: email };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erreur email inconnue";
    if (message.includes("recipient_mismatch") || message.includes("Recipient does not match run")) {
      return sendAvecBrevo("Blocage Lovable recipient_mismatch");
    }
    return {
      status: "failed",
      reason: message,
    };
  }
}

/** Géocodage via l'API Adresse (data.gouv.fr) — gratuite et sans clé. */
async function geocode(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://api-adresse.data.gouv.fr/search/?limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const c = json.features?.[0]?.geometry?.coordinates;
    if (!c) return null;
    return { lng: c[0], lat: c[1] };
  } catch {
    return null;
  }
}

export const listRendezVous = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // Pas de limite ni de fenêtre de dates : la carte et les onglets (en cours / annulés /
    // clôturés) doivent voir tous les rendez-vous, y compris les chantiers archivés anciens
    // et les rendez-vous à venir. Un plafond de 500 lignes triées par date croissante coupait
    // silencieusement les rendez-vous les plus récents/futurs dès que la table dépassait 500 lignes.
    const { data, error } = await context.supabase
      .from("rendezvous")
      .select("*")
      .order("date_debut", { ascending: true })
      .limit(5000);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const createRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: RendezVousInput) => rdvSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const geo = await geocode([data.adresse, data.cp_ville].filter(Boolean).join(" "));
    const tech = technicienByNom(data.technicien);
    const trajet = geo
      ? await trajetDepuisBase(geo.lat, geo.lng, tech ? { lat: tech.lat, lng: tech.lng } : undefined)
      : null;

    // Donneur d'ordre reconnu : on relie sa fiche (email des retours, délai de paiement).
    let lienPartenaire: { partenaire_id?: string; origine?: "sous_traitance"; delai_paiement_jours?: number } = {};
    const nomP = data.partenaire?.trim();
    if (nomP) {
      const { data: parts } = await context.supabase.from("partenaires").select("id, nom, delai_paiement_jours");
      const norm = (x: string) => x.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const p = (parts ?? []).find((x) => norm(x.nom) === norm(nomP));
      if (p) lienPartenaire = { partenaire_id: p.id, origine: "sous_traitance", delai_paiement_jours: p.delai_paiement_jours };
    }
    const { data: row, error } = await context.supabase
      .from("rendezvous")
      .insert({
        ...data,
        ...lienPartenaire,
        user_id: context.userId,
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        distance_km: trajet?.distance_km ?? null,
        duree_trajet_min: trajet?.duree_trajet_min ?? null,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id, geocode: Boolean(geo) };
  });

export const updateStatutRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; statut: string }) =>
    z
      .object({
        id: z.string().uuid(),
        statut: z.enum(STATUTS_CHANTIER),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: avant, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("id, statut, client_telephone, client_email, client_nom, date_debut, adresse, cp_ville, designation, titre")
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);

    const { error } = await context.supabase
      .from("rendezvous")
      .update({ statut: data.statut })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    let sms: SmsOutcome | null = null;
    let email: EmailOutcome | null = null;
    const passeEnConfirme = data.statut === "confirme" && avant?.statut !== "confirme";
    if (passeEnConfirme) {
      email = await envoyerEmailRendezVousConfirmation({
        id: avant.id,
        client_email: avant.client_email,
        client_nom: avant.client_nom,
        date_debut: avant.date_debut,
        adresse: avant.adresse,
        cp_ville: avant.cp_ville,
        designation: avant.designation,
        titre: avant.titre,
      });
      sms = await envoyerSmsRendezVousConfirmation({
        client_telephone: avant.client_telephone,
        client_nom: avant.client_nom,
        date_debut: avant.date_debut,
        adresse: avant.adresse,
        cp_ville: avant.cp_ville,
        designation: avant.designation,
        titre: avant.titre,
      });
    }

    return { ok: true, sms, email };
  });

const dossierSchema = z.object({
  id: z.string().uuid(),
  titre: z.string().trim().min(1).max(160),
  type: z.enum(["visite", "installation", "maintenance", "sav", "controle"]),
  nature_dossier: z.enum(NATURES_INTERVENTION).optional().nullable(),
  statut: z.enum(STATUTS_CHANTIER),
  client_nom: z.string().trim().min(1).max(160),
  client_telephone: z.string().trim().max(40).optional().nullable(),
  client_email: z.string().trim().max(255).optional().nullable(),
  adresse: z.string().trim().min(3).max(300),
  cp_ville: z.string().trim().max(160).optional().nullable(),
  date_debut: z.string().min(10).max(40),
  duree_min: z.coerce.number().int().min(15).max(1440).default(120),
  creneau_fin: z.string().regex(/^[0-2]\d:[0-5]\d$/).optional().nullable().or(z.literal("").transform(() => null)),
  technicien: z.string().trim().max(160).optional().nullable(),
  notes: z.string().trim().max(4000).optional().nullable(),
  origine: z.enum(["direct", "sous_traitance"]).default("direct"),
  partenaire: z.string().trim().max(160).optional().nullable(),
  montant_ht: num(0, 1_000_000, 0),
  tva_pct: num(0, 30, 20),
  statut_facturation: z.enum(["a_facturer", "facture", "paye"]).default("a_facturer"),
  designation: z.string().trim().max(200).optional().nullable(),
  etiquettes: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  metrage_m: num(0, 10000, 0),
  puissance_borne: z.string().trim().max(40).optional().nullable(),
  phase_installation: z.string().trim().max(40).optional().nullable(),
  type_pose: z.string().trim().max(80).optional().nullable(),
  sous_traitant_id: z.string().uuid().optional().nullable(),
  reseau_client: z.string().trim().max(160).optional().nullable(),
  retour_repartiteur: z.boolean().optional(),
  montant_sous_traitant_ht: z.number().min(0).max(1_000_000).optional().nullable(),
});

export const updateDossierRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: DossierRendezVousInput) => dossierSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const { data: avant, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("id, statut, date_debut, termine_at, probleme, statut_facturation")
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);

    const d = new Date(data.date_debut);
    if (Number.isNaN(d.getTime())) throw new Error("Date de rendez-vous invalide.");

    const geo = await geocode([data.adresse, data.cp_ville].filter(Boolean).join(" "));
    const tech = technicienByNom(data.technicien);
    let baseDepart: { lat: number; lng: number } | undefined = tech
      ? { lat: tech.lat, lng: tech.lng }
      : undefined;
    if (data.sous_traitant_id) {
      const { data: st } = await context.supabase
        .from("partenaires")
        .select("base_lat, base_lng")
        .eq("id", data.sous_traitant_id)
        .maybeSingle();
      if (st?.base_lat != null && st?.base_lng != null)
        baseDepart = { lat: Number(st.base_lat), lng: Number(st.base_lng) };
    }
    const trajet = geo ? await trajetDepuisBase(geo.lat, geo.lng, baseDepart) : null;

    const patch = {
      sous_traitant_id: data.sous_traitant_id ?? null,
      montant_sous_traitant_ht: data.montant_sous_traitant_ht ?? null,
      titre: data.titre,
      type: data.type,
      ...(data.nature_dossier !== undefined ? { nature_dossier: data.nature_dossier } : {}),
      statut: data.statut,
      client_nom: data.client_nom,
      client_telephone: data.client_telephone ?? null,
      client_email: data.client_email ?? null,
      adresse: data.adresse,
      cp_ville: data.cp_ville ?? null,
      date_debut: d.toISOString(),
      duree_min: data.duree_min,
      technicien: data.technicien ?? null,
      notes: data.notes ?? null,
      origine: data.origine,
      partenaire: data.partenaire ?? null,
      montant_ht: data.montant_ht,
      tva_pct: data.tva_pct,
      statut_facturation: data.statut_facturation,
      designation: data.designation ?? null,
      etiquettes: data.etiquettes ?? [],
      ...(data.reseau_client !== undefined ? { reseau_client: data.reseau_client || null } : {}),
      ...(data.creneau_fin !== undefined ? { creneau_fin: data.creneau_fin || null } : {}),
      metrage_m: data.metrage_m,
      ...(data.retour_repartiteur !== undefined ? { retour_repartiteur: data.retour_repartiteur } : {}),
      puissance_borne: data.puissance_borne ?? null,
      phase_installation: data.phase_installation ?? null,
      type_pose: data.type_pose ?? null,
      lat: geo?.lat ?? null,
      lng: geo?.lng ?? null,
      distance_km: trajet?.distance_km ?? null,
      duree_trajet_min: trajet?.duree_trajet_min ?? null,
      date_a_confirmer: false,
      ...repriseApresNouvelleDate(avant, d.toISOString(), data.statut),
    };

    const { error } = await context.supabase.from("rendezvous").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);

    let sms: SmsOutcome | null = null;
    let email: EmailOutcome | null = null;
    const passeEnConfirme = patch.statut === "confirme" && avant?.statut !== "confirme";
    if (passeEnConfirme) {
      email = await envoyerEmailRendezVousConfirmation({
        id: data.id,
        client_email: data.client_email ?? null,
        client_nom: data.client_nom,
        date_debut: patch.date_debut,
        adresse: data.adresse,
        cp_ville: data.cp_ville ?? null,
        designation: data.designation ?? null,
        titre: data.titre,
      });
      sms = await envoyerSmsRendezVousConfirmation({
        client_telephone: data.client_telephone ?? null,
        client_nom: data.client_nom,
        date_debut: patch.date_debut,
        adresse: data.adresse,
        cp_ville: data.cp_ville ?? null,
        designation: data.designation ?? null,
        titre: data.titre,
      });
    }

    return { ok: true as const, geocode: Boolean(geo), sms, email };
  });

/** Modification de l'adresse d'un rendez-vous : re-géocodage + recalcul du trajet. */
export const updateAdresseRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; adresse: string; cp_ville?: string | null }) =>
    z
      .object({
        id: z.string().uuid(),
        adresse: z.string().trim().min(3).max(300),
        cp_ville: z.string().trim().max(160).optional().nullable(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: current, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("technicien")
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);

    const geo = await geocode([data.adresse, data.cp_ville].filter(Boolean).join(" "));
    const tech = technicienByNom(current?.technicien);
    const trajet = geo
      ? await trajetDepuisBase(geo.lat, geo.lng, tech ? { lat: tech.lat, lng: tech.lng } : undefined)
      : null;

    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        adresse: data.adresse,
        cp_ville: data.cp_ville ?? null,
        lat: geo?.lat ?? null,
        lng: geo?.lng ?? null,
        distance_km: trajet?.distance_km ?? null,
        duree_trajet_min: trajet?.duree_trajet_min ?? null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, geocode: Boolean(geo) };
  });

/**
 * Archive (ou sort des archives) un chantier clôturé, sans le supprimer.
 * À l'archivage, envoie automatiquement le bilan et les photos au client
 * et au partenaire donneur d'ordre (une seule fois par chantier).
 */
export const archiverRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; archive: boolean; notifier?: boolean }) =>
    z
      .object({
        id: z.string().uuid(),
        archive: z.boolean(),
        notifier: z.boolean().default(true),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const maintenant = new Date().toISOString();
    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        archive: data.archive,
        archive_at: data.archive ? maintenant : null,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    if (!data.archive || !data.notifier) return { ok: true, envois: 0 };

    let envois = 0;
    try {
      const { data: rdv } = await context.supabase
        .from("rendezvous")
        .select(
          "id, public_token, client_nom, client_email, adresse, cp_ville, titre, designation, partenaire, partenaire_id, date_debut, temps_travail_secondes, travail_repris_at, temps_suivi_depuis, demarre_at, termine_at, metrage_m, puissance_borne, phase_installation, type_pose, montant_ht, notif_archive_at",
        )
        .eq("id", data.id)
        .single();
      if (!rdv || rdv.notif_archive_at) return { ok: true, envois: 0 };

      // Photos du chantier : liens signés valables 7 jours.
      const { data: photos } = await context.supabase
        .from("rendezvous_photos")
        .select("path")
        .eq("rendezvous_id", data.id)
        .order("created_at", { ascending: true })
        .limit(6);
      let urls: string[] = [];
      if (photos?.length) {
        const { data: signed } = await context.supabase.storage
          .from("chantier-photos")
          .createSignedUrls(
            photos.map((p) => p.path),
            60 * 60 * 24 * 7,
          );
        urls = (signed ?? [])
          .map((s) => s.signedUrl)
          .filter((u): u is string => Boolean(u));
      }

      const dureeMin = minutesTravaillees(rdv);

      const base = {
        client_nom: rdv.client_nom,
        adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
        objet: rdv.designation || rdv.titre,
        partenaire: rdv.partenaire,
        date_debut: rdv.date_debut,
        demarre_at: rdv.demarre_at,
        termine_at: rdv.termine_at,
        duree_min: dureeMin,
        metrage_m: rdv.metrage_m,
        puissance_borne: rdv.puissance_borne,
        phase_installation: rdv.phase_installation,
        type_pose: rdv.type_pose,
        photos: urls,
        zip_url: urls.length ? lienDossierPhotos(rdv.public_token) : null,
      };

      const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");

      // 1) Le client : bilan sans montant.
      const emailClient = rdv.client_email?.trim();
      if (emailClient) {
        try {
          const res = await sendTemplateEmail("chantier-archive", emailClient, {
            templateData: { ...base, destinataire: "client" },
            idempotencyKey: `chantier-archive-client-${data.id}`,
          });
          if (res.sent) envois += 1;
        } catch {
          /* échec d'envoi : l'archivage reste valable */
        }
      }

      // 2) Le partenaire donneur d'ordre : bilan complet avec le montant.
      let emailPartenaire: string | null = null;
      if (rdv.partenaire_id) {
        const { data: p } = await context.supabase
          .from("partenaires")
          .select("email")
          .eq("id", rdv.partenaire_id)
          .maybeSingle();
        emailPartenaire = p?.email?.trim() || null;
      }
      if (emailPartenaire && emailPartenaire !== emailClient) {
        try {
          const res = await sendTemplateEmail("chantier-archive", emailPartenaire, {
            copieEnsio: await (await import("@/lib/copie-ensio.server")).resoudreCopieEnsio(context.supabase, emailPartenaire, rdv.partenaire),
            templateData: { ...base, destinataire: "partenaire", montant_ht: rdv.montant_ht },
            idempotencyKey: `chantier-archive-partenaire-${data.id}`,
          });
          if (res.sent) envois += 1;
        } catch {
          /* échec d'envoi : l'archivage reste valable */
        }
      }

      if (envois > 0) {
        await context.supabase
          .from("rendezvous")
          .update({ notif_archive_at: maintenant })
          .eq("id", data.id);
      }
    } catch {
      /* le bilan n'a pas pu partir : le chantier est tout de même archivé */
    }
    return { ok: true, envois };
  });

export const deleteRendezVous = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("rendezvous").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = context.supabase;
    const [demandes, devis, rapports, rdv, factures, attLignes, attEntetes] = await Promise.all([
      s
        .from("demande_requests")
        .select("id, nom, email, telephone, code_postal, formule, status, created_at")
        .order("created_at", { ascending: false })
        .limit(40),
      s.from("devis").select("id, numero, client_nom, total_ttc, statut, created_at")
        .order("created_at", { ascending: false })
        .limit(8),
      s.from("rapports").select("id, numero, type, client_nom, date_intervention")
        .order("created_at", { ascending: false })
        .limit(5),
      s
        .from("rendezvous")
        .select("*")
        .eq("archive", false)
        .order("date_debut", { ascending: true })
        .limit(1000),
      s.from("factures").select("id, numero, client_nom, total_ttc, statut, date_emission, date_echeance, paid_at, bon_commande, numero_affaire")
        .order("created_at", { ascending: false })
        .limit(500),
      // Lignes d'attachement rattachées à un chantier : sert au montant par chantier réceptionné.
      s
        .from("attachement_items")
        .select("attachement_id, rendezvous_id, quantite, prix_unitaire")
        .not("rendezvous_id", "is", null),
      s.from("attachements_travaux").select("id, numero, statut, depose_at, envoye_facturation_at, paye_at, facture_id"),
    ]);
    // Devis rattachés à un chantier : montant HT affiché à côté de l'attachement et de la facture.
    const { data: devisChantiers } = await s
      .from("devis")
      .select("rendezvous_id, total_ht, statut")
      .not("rendezvous_id", "is", null);
    const devisParRdv = new Map<string, number>();
    for (const d of devisChantiers ?? []) {
      if (!d.rendezvous_id || ["refuse", "annule", "expire"].includes(String(d.statut))) continue;
      devisParRdv.set(d.rendezvous_id, (devisParRdv.get(d.rendezvous_id) ?? 0) + Number(d.total_ht ?? 0));
    }

    const now = Date.now();
    const annules = new Set(
      (attEntetes.data ?? []).filter((a: any) => a.statut === "annule").map((a: any) => a.id),
    );
    const montants = new Map<string, number>();
    for (const ligne of attLignes.data ?? []) {
      if (!ligne.rendezvous_id || annules.has(ligne.attachement_id)) continue;
      const precedent = montants.get(ligne.rendezvous_id) ?? 0;
      montants.set(
        ligne.rendezvous_id,
        precedent + Number(ligne.quantite ?? 0) * Number(ligne.prix_unitaire ?? 0),
      );
    }
    const enteteParId = new Map((attEntetes.data ?? []).map((a: any) => [a.id, a]));
    // Part facturée d'un chantier = ses lignes d'attachement déjà transformées en facture
    // (une facture hebdomadaire couvre plusieurs chantiers : on ne répète jamais son total).
    const factures_ = new Map<string, number>();
    for (const ligne of attLignes.data ?? []) {
      if (!ligne.rendezvous_id || annules.has(ligne.attachement_id)) continue;
      if (!enteteParId.get(ligne.attachement_id)?.facture_id) continue;
      factures_.set(ligne.rendezvous_id, (factures_.get(ligne.rendezvous_id) ?? 0) + Number(ligne.quantite ?? 0) * Number(ligne.prix_unitaire ?? 0));
    }
    const attParRdv = new Map<string, any>();
    for (const ligne of attLignes.data ?? []) {
      if (!ligne.rendezvous_id || annules.has(ligne.attachement_id)) continue;
      const a = enteteParId.get(ligne.attachement_id);
      const deja = attParRdv.get(ligne.rendezvous_id);
      // Priorité à l'attachement déjà facturé (un TS séparé ne doit pas masquer la facture).
      if (deja && (deja.facture_id || !a?.facture_id)) continue;
      if (a) attParRdv.set(ligne.rendezvous_id, { id: a.id, numero: a.numero, depose_at: a.depose_at, envoye_facturation_at: a.envoye_facturation_at, paye_at: a.paye_at, facture_id: a.facture_id });
    }
    const rows = (rdv.data ?? []).map((r) => ({
      ...r,
      montant_ht: Math.round((montants.get(r.id) ?? 0) * 100) / 100,
      montant_facture_ht: Math.round((factures_.get(r.id) ?? 0) * 100) / 100,
      montant_devis_ht: Math.round((devisParRdv.get(r.id) ?? 0) * 100) / 100,
      attachement: (attParRdv.get(r.id) ?? null) as { id: string; numero: string; depose_at: string | null; envoye_facturation_at: string | null; paye_at: string | null; facture_id: string | null } | null,
    }));
    // Chantiers archivés mais déjà facturés : restent visibles dans la réception (jamais comptés ailleurs).
    const presents = new Set(rows.map((r) => r.id));
    const archivesFactures = [...factures_.keys()].filter((id) => !presents.has(id));
    const { data: archivesRdv } = archivesFactures.length
      ? await s.from("rendezvous").select("*").in("id", archivesFactures)
      : { data: [] as any[] };
    const rendezvousFacturesArchives = (archivesRdv ?? []).map((r: any) => ({
      ...r,
      montant_ht: Math.round((montants.get(r.id) ?? 0) * 100) / 100,
      montant_facture_ht: Math.round((factures_.get(r.id) ?? 0) * 100) / 100,
      montant_devis_ht: Math.round((devisParRdv.get(r.id) ?? 0) * 100) / 100,
      attachement: (attParRdv.get(r.id) ?? null) as { id: string; numero: string; depose_at: string | null; envoye_facturation_at: string | null; paye_at: string | null; facture_id: string | null } | null,
    }));
    const aVenir = rows.filter(
      (r) => new Date(r.date_debut).getTime() >= now && r.statut !== "annule",
    );
    const devisRows = devis.data ?? [];
    const demandeRows = demandes.data ?? [];
    const factureRows = factures.data ?? [];
    const debutMois = new Date();
    debutMois.setDate(1);
    debutMois.setHours(0, 0, 0, 0);

    const caEncaisse = factureRows
      .filter((f) => f.statut === "payee")
      .reduce((t, f) => t + Number(f.total_ttc ?? 0), 0);
    const caEnAttente = factureRows
      .filter((f) => f.statut === "envoyee" || f.statut === "validee")
      .reduce((t, f) => t + Number(f.total_ttc ?? 0), 0);
    const aEncaisser = factureRows
      .filter((f) => f.statut === "envoyee" || f.statut === "validee")
      .sort((a, b) => String(a.date_echeance).localeCompare(String(b.date_echeance)));
    const encaissees = factureRows
      .filter((f) => f.statut === "payee")
      .sort((a, b) => String(b.paid_at).localeCompare(String(a.paid_at)))
      .slice(0, 8);
    const brouillons = factureRows.filter((f) => f.statut === "brouillon");
    const caMois = factureRows
      .filter((f) => f.paid_at && new Date(f.paid_at).getTime() >= debutMois.getTime())
      .reduce((t, f) => t + Number(f.total_ttc ?? 0), 0);

    return {
      demandes: demandeRows,
      devis: devisRows,
      rapports: rapports.data ?? [],
      rendezvous: rows,
      rendezvousFacturesArchives,
      factures: factureRows.slice(0, 6),
      aEncaisser,
      encaissees,
      brouillonsNb: brouillons.length,
      brouillonsTtc: brouillons.reduce((t, f) => t + Number(f.total_ttc ?? 0), 0),
      stats: {
        rdvAVenir: aVenir.length,
        rdvSemaine: aVenir.filter(
          (r) => new Date(r.date_debut).getTime() <= now + 7 * 864e5,
        ).length,
        installations: rows.filter((r) => r.statut === "realise").length,
        chantiersValides: rows.filter((r) => r.chantier_valide).length,
        chantiersTerminesAFacturer: rows.filter(
          (r) => (r.statut === "termine" || r.statut === "realise") && r.statut_facturation === "a_facturer",
        ).length,
        kmPlanifies: aVenir.reduce((t, r) => t + Number(r.distance_km ?? 0), 0),
        caDevis: devisRows.reduce((t, d) => t + Number(d.total_ttc ?? 0), 0),
        caEncaisse,
        caEnAttente,
        caMois,
        demandesNouvelles: demandeRows.filter((d) => d.status === "nouveau").length,
        demandesAcceptees: demandeRows.filter((d) => d.status === "accepte").length,
        demandesTotal: demandeRows.length,
      },
    };
  });


/** Validation de chantier : confirme qu'une intervention a bien été réalisée. */
export const validerChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; valide: boolean; commentaire?: string | null; par?: string | null }) =>
    z
      .object({
        id: z.string().uuid(),
        valide: z.boolean(),
        commentaire: z.string().trim().max(2000).optional().nullable(),
        par: z.string().trim().max(160).optional().nullable(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        chantier_valide: data.valide,
        chantier_valide_at: data.valide ? new Date().toISOString() : null,
        chantier_valide_par: data.valide ? (data.par ?? null) : null,
        chantier_commentaire: data.commentaire ?? null,
        ...(data.valide ? { statut: "realise" } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Liste courte des chantiers, pour rattacher un devis à une intervention. */
export const listChantiersLight = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("rendezvous")
      .select("id, titre, client_nom, adresse, cp_ville, date_debut, statut")
      .order("date_debut", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return data ?? [];
  });

/** Mise à jour des informations commerciales d'une intervention. */
export const updateFacturationRdv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: {
    id: string;
    origine: "direct" | "sous_traitance";
    partenaire?: string | null;
    montant_ht: number;
    tva_pct?: number;
    statut_facturation: "a_facturer" | "facture" | "paye";
    designation?: string | null;
    etiquettes?: string[];
    metrage_m?: number;
    retour_repartiteur?: boolean;
    puissance_borne?: string | null;
    phase_installation?: string | null;
    type_pose?: string | null;
  }) =>
    z
      .object({
        id: z.string().uuid(),
        origine: z.enum(["direct", "sous_traitance"]),
        partenaire: z.string().trim().max(160).optional().nullable(),
        montant_ht: num(0, 1_000_000, 0),
        tva_pct: num(0, 30, 20),
        statut_facturation: z.enum(["a_facturer", "facture", "paye"]),
        designation: z.string().trim().max(200).optional().nullable(),
        etiquettes: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
        metrage_m: num(0, 10000, 0),
        puissance_borne: z.string().trim().max(40).optional().nullable(),
        phase_installation: z.string().trim().max(40).optional().nullable(),
        type_pose: z.string().trim().max(80).optional().nullable(),
        retour_repartiteur: z.boolean().optional(),
      })
      .parse(raw),
  )

  .handler(async ({ data, context }) => {
    const { id, ...patch } = data;
    const { error } = await context.supabase.from("rendezvous").update(patch).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Lien public et unique du dossier photos d'un chantier (archive ZIP). */
function lienDossierPhotos(token: string): string {
  const base = process.env["PUBLIC_SITE_URL"]?.trim() || "https://www.irvetechnologie.fr";
  return `${base.replace(/\/$/, "")}/api/public/retour/${token}.zip`;
}

/** Lien public du dernier PV signé du chantier (page client avec téléchargement PDF), null si aucun. */
async function lienPvSigne(supabase: any, rendezvousId: string): Promise<string | null> {
  const { data } = await supabase
    .from("rapport_remplis")
    .select("public_token")
    .eq("rendezvous_id", rendezvousId)
    .not("signed_at", "is", null)
    .order("signed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.public_token) return null;
  const base = process.env["PUBLIC_SITE_URL"]?.trim() || "https://www.irvetechnologie.fr";
  return `${base.replace(/\/$/, "")}/rapport-donneur/${data.public_token}`;
}

/** Lien privé du client pour confirmer son rendez-vous. */
function lienConfirmationRdv(token: string): string {
  const base = process.env["PUBLIC_SITE_URL"]?.trim() || "https://www.irvetechnologie.fr";
  return `${base.replace(/\/$/, "")}/rdv/${token}`;
}

/**
 * Envoie au client la proposition de rendez-vous (date choisie par l'équipe).
 * Le client confirme ou demande un autre créneau depuis son lien privé.
 */
export const envoyerPropositionRdv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; date_debut?: string | null; relance?: boolean }) =>
    z
      .object({
        id: z.string().uuid(),
        date_debut: z.string().min(10).max(40).optional().nullable(),
        relance: z.boolean().default(false),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select(
        "id, public_token, client_nom, client_email, adresse, cp_ville, titre, designation, date_debut, duree_min, statut, termine_at, probleme",
      )
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);

    const email = rdv.client_email?.trim();
    if (!email) throw new Error("Ce chantier n'a pas d'adresse e-mail client.");

    const dateProposee = data.date_debut ? new Date(data.date_debut).toISOString() : rdv.date_debut;
    const maintenant = new Date().toISOString();

    const { error: upErr } = await context.supabase
      .from("rendezvous")
      .update({
        date_debut: dateProposee,
        rdv_propose_at: maintenant,
        rdv_confirme_at: null,
        rdv_refuse_at: null,
        rdv_client_message: null,
        date_a_confirmer: true,
        ...repriseApresNouvelleDate(rdv, dateProposee),
      })
      .eq("id", data.id);
    if (upErr) throw new Error(upErr.message);

    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await sendTemplateEmail("rdv-proposition", email, {
      idempotencyKey: `rdv-proposition-${data.id}-${dateProposee}-${data.relance ? "relance" : "envoi"}`,
      templateData: {
        client_nom: rdv.client_nom,
        date_debut: dateProposee,
        duree_min: rdv.duree_min,
        adresse: rdv.adresse,
        cp_ville: rdv.cp_ville,
        objet: rdv.designation || rdv.titre,
        lien: lienConfirmationRdv(rdv.public_token),
      },
    });

    if (!result.sent) {
      throw new Error(
        result.reason === "recipient_suppressed"
          ? "Cette adresse e-mail est bloquée (désinscription ou rejet précédent)."
          : "L'envoi d'e-mail n'est pas disponible pour le moment.",
      );
    }
    return { ok: true as const, destinataire: email, date_debut: dateProposee };
  });

/* ------------------------------------------------------------------ */
/* Suivi en direct du chantier : démarrage, fin, notification         */
/* ------------------------------------------------------------------ */

/** Démarrage des travaux : le chantier passe « en cours » avec l'heure d'arrivée. */
export const demarrerChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; demarre: boolean }) =>
    z.object({ id: z.string().uuid(), demarre: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    if (!data.demarre) {
      const { annulerDemarrage } = await import('./demarrage-chantier.server');
      return annulerDemarrage(context.supabase, data.id);
    }
    const { error } = await context.supabase
      .from("rendezvous")
      .update(
        data.demarre
          ? { demarre_at: new Date().toISOString(), termine_at: null, statut: "en_cours" }
          : { demarre_at: null, statut: "confirme" },
      )
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Mise en pause : le partenaire reçoit l'alerte d'avancement, pas un rapport de fin. */
export const pauserChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; pause: boolean }) =>
    z.object({ id: z.string().uuid(), pause: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rendezvous")
      .update({ statut: data.pause ? "en_pause" : "en_cours" })
      .eq("id", data.id)
      .not("demarre_at", "is", null)
      .is("termine_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Fin de chantier : enregistre l'heure de fin, passe le chantier en « terminé »
 * et prévient par email le client (ou le partenaire donneur d'ordre).
 */
export const terminerChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; notifier?: boolean }) =>
    z.object({ id: z.string().uuid(), notifier: z.boolean().default(true) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select(
        "id, public_token, type, client_nom, client_email, adresse, cp_ville, titre, designation, partenaire, partenaire_id, reseau_client, temps_travail_secondes, travail_repris_at, temps_suivi_depuis, demarre_at, metrage_inclus_m, metrage_reel_m, retour_observations, retour_delestage, delai_paiement_jours, montant_ht",
      )
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);

    // Seule la photo PV des dossiers ENSIO concernés bloque la clôture.
    const { data: photosRows, error: photosErr } = await context.supabase
      .from("rendezvous_photos")
      .select("categorie, path")
      .eq("rendezvous_id", data.id);

    if (photosErr) throw new Error("Impossible de vérifier les photos du chantier. Réessayez.");
    const { data: pvRows } = await context.supabase
      .from("rapport_remplis")
      .select("signed_at, signature_client")
      .eq("rendezvous_id", data.id);
    const { data: cri } = await context.supabase
      .from("cri_total")
      .select("signature_client")
      .eq("rendezvous_id", data.id)
      .maybeSingle();
    const pvSigne = (pvRows ?? []).some((r) => r.signed_at || r.signature_client) || !!cri?.signature_client;
    verifierPhotoPv(rdv.partenaire, rdv.reseau_client, photosRows ?? [], pvSigne);

    const fin = new Date();
    const dureeMin = minutesTravaillees(rdv, fin.getTime());

    // Délai de paiement : celui du chantier, sinon celui convenu avec le partenaire, sinon 30 jours.
    let delai = rdv.delai_paiement_jours == null ? null : Number(rdv.delai_paiement_jours);
    if (delai == null && rdv.partenaire_id) {
      const { data: part } = await context.supabase
        .from("partenaires")
        .select("delai_paiement_jours")
        .eq("id", rdv.partenaire_id)
        .maybeSingle();
      if (part?.delai_paiement_jours != null) delai = Number(part.delai_paiement_jours);
    }
    if (delai == null) delai = 30;
    const echeance = new Date(fin);
    echeance.setDate(echeance.getDate() + delai);

    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        termine_at: fin.toISOString(),
        statut: "termine",
        chantier_valide: true,
        chantier_valide_at: fin.toISOString(),
        delai_paiement_jours: delai,
        echeance_paiement: echeance.toISOString().slice(0, 10),
        statut_facturation: "a_facturer",
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    let notifie = false;
    if (data.notifier) {
      try {
        const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
        const { COMPANY } = await import("@/lib/company");
        // Donneur d'ordre : email principal + copie de la fiche partenaire, envoi individuel dédupliqué.
        let part: { email: string | null; email_copie: string | null } | null = null;
        if (rdv.partenaire_id) {
          const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").eq("id", rdv.partenaire_id).maybeSingle();
          part = p;
        } else if (rdv.partenaire?.trim()) {
          const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").ilike("nom", rdv.partenaire.trim()).limit(1).maybeSingle();
          part = p;
        }
        const vus = new Set<string>();
        const destinataires = [part?.email, part?.email_copie, rdv.client_email, COMPANY.email]
          .map((e) => e?.trim())
          .filter((e): e is string => !!e && !vus.has(e.toLowerCase()) && !!vus.add(e.toLowerCase()));
        // Toutes les photos du retour de travaux en un seul lien de téléchargement.
        const zipUrl = (photosRows ?? []).length ? lienDossierPhotos(rdv.public_token) : null;
        const pvUrl = await lienPvSigne(context.supabase, data.id);
        const inclus = Number(rdv.metrage_inclus_m ?? metrageInclusDefaut(rdv.partenaire));
        const reel = rdv.metrage_reel_m == null ? null : Number(rdv.metrage_reel_m);
        for (const destinataire of destinataires) {
          const res = await sendTemplateEmail("chantier-termine", destinataire, {
            templateData: {
              client_nom: rdv.client_nom,
              adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
              objet: rdv.designation || rdv.titre,
              partenaire: rdv.partenaire,
              termine_at: fin.toISOString(),
              duree_min: dureeMin,
              metrage_inclus_m: inclus,
              metrage_reel_m: reel,
              supplement_m: reel == null ? null : Math.max(0, reel - inclus),
              observations: rdv.retour_observations,
              delestage: rdv.retour_delestage,
              zip_url: zipUrl,
              pv_url: pvUrl,
            },
            idempotencyKey: `chantier-termine-${data.id}-${destinataire.toLowerCase()}`,
          });
          if (res.sent) notifie = true;
        }
      } catch {
        notifie = false;
      }
      await context.supabase
        .from("rendezvous")
        .update({ notif_fin_at: notifie ? fin.toISOString() : null })
        .eq("id", data.id);
    }

    const { creerNotification } = await import("@/lib/notifications.server");
    await creerNotification(context.supabase, {
      type: "chantier_termine",
      titre: `Chantier terminé — ${rdv.client_nom}`,
      message: "Attachement à préparer.",
      lien: "/attachements",
      montant: rdv.montant_ht == null ? null : Number(rdv.montant_ht),
      meta: { rendezvous_id: data.id },
    });

    return { ok: true, notifie, duree_min: dureeMin };
  });

/**
 * Renvoie le retour de travaux d'un chantier terminé au donneur d'ordre
 * (email principal + copie de la fiche partenaire) et au client, sans modifier le chantier.
 */
export const renvoyerRetourTravaux = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; destinataire?: string }) =>
    z.object({ id: z.string().uuid(), destinataire: z.string().email().optional() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select(
        "id, public_token, client_nom, client_email, adresse, cp_ville, titre, designation, partenaire, partenaire_id, temps_travail_secondes, travail_repris_at, temps_suivi_depuis, demarre_at, termine_at, metrage_inclus_m, metrage_reel_m, retour_observations, retour_delestage",
      )
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);
    if (!rdv.termine_at) throw new Error("Ce chantier n'est pas encore terminé.");

    const { data: photosRows } = await context.supabase
      .from("rendezvous_photos")
      .select("categorie, path")
      .eq("rendezvous_id", data.id);

    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const { COMPANY } = await import("@/lib/company");
    let part: { email: string | null; email_copie: string | null } | null = null;
    if (rdv.partenaire_id) {
      const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").eq("id", rdv.partenaire_id).maybeSingle();
      part = p;
    } else if (rdv.partenaire?.trim()) {
      const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").ilike("nom", rdv.partenaire.trim()).limit(1).maybeSingle();
      part = p;
    }
    const vus = new Set<string>();
    const destinataires = [data.destinataire?.trim() || part?.email, part?.email_copie, data.destinataire ? null : rdv.client_email, COMPANY.email]
          .map((e) => e?.trim())
          .filter((e): e is string => !!e && !vus.has(e.toLowerCase()) && !!vus.add(e.toLowerCase()));

    const fin = rdv.termine_at ? new Date(rdv.termine_at) : new Date();
    const dureeMin = minutesTravaillees(rdv, fin.getTime());
    const zipUrl = (photosRows ?? []).length ? lienDossierPhotos(rdv.public_token) : null;
    const pvUrl = await lienPvSigne(context.supabase, data.id);
    const inclus = Number(rdv.metrage_inclus_m ?? metrageInclusDefaut(rdv.partenaire));
    const reel = rdv.metrage_reel_m == null ? null : Number(rdv.metrage_reel_m);

    const envoyes: string[] = [];
    for (const destinataire of destinataires) {
      const res = await sendTemplateEmail("chantier-termine", destinataire, {
        templateData: {
          client_nom: rdv.client_nom,
          adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
          objet: rdv.designation || rdv.titre,
          partenaire: rdv.partenaire,
          termine_at: fin.toISOString(),
          duree_min: dureeMin,
          metrage_inclus_m: inclus,
          metrage_reel_m: reel,
          supplement_m: reel == null ? null : Math.max(0, reel - inclus),
          observations: rdv.retour_observations,
          delestage: rdv.retour_delestage,
          zip_url: zipUrl,
          pv_url: pvUrl,
        },
        // Renvoi explicite après correction (photos, métrage…) : clé unique à chaque
        // renvoi pour que l'email reparte réellement, sans toucher à la clôture.
        idempotencyKey: `chantier-termine-renvoi-${data.id}-${destinataire.toLowerCase()}-${Date.now()}`,
      });
      if (res.sent) envoyes.push(destinataire);
    }
    return { ok: true, envoyes };
  });

/** Rapport d'échec chantier : signale le chantier et envoie motif + photos au donneur d'ordre (copie équipe). */
export const envoyerEchecChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; motif: string; message: string }) =>
    z.object({ id: z.string().uuid(), motif: z.string().trim().min(1).max(120), message: z.string().trim().min(1).max(3000) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error } = await context.supabase
      .from("rendezvous")
      .select("id, public_token, client_nom, adresse, cp_ville, partenaire, partenaire_id")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    const maintenant = new Date().toISOString();
    const { error: upErr } = await context.supabase
      .from("rendezvous")
      .update({ probleme: true, probleme_note: `${data.motif} — ${data.message}`.slice(0, 500), echec_at: maintenant, echec_motif: data.motif })
      .eq("id", data.id);
    if (upErr) throw new Error(upErr.message);

    const { count } = await context.supabase.from("rendezvous_photos").select("id", { count: "exact", head: true }).eq("rendezvous_id", data.id);
    let part: { email: string | null; email_copie: string | null } | null = null;
    if (rdv.partenaire_id) {
      const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").eq("id", rdv.partenaire_id).maybeSingle();
      part = p;
    } else if (rdv.partenaire?.trim()) {
      const { data: p } = await context.supabase.from("partenaires").select("email, email_copie").ilike("nom", rdv.partenaire.trim()).limit(1).maybeSingle();
      part = p;
    }
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const { COMPANY } = await import("@/lib/company");
    const vus = new Set<string>();
    const destinataires = [part?.email, part?.email_copie, COMPANY.email]
      .map((e) => e?.trim())
      .filter((e): e is string => !!e && !vus.has(e.toLowerCase()) && !!vus.add(e.toLowerCase()));
    const envoyes: string[] = [];
    for (const destinataire of destinataires) {
      const res = await sendTemplateEmail("chantier-echec", destinataire, {
        templateData: {
          client_nom: rdv.client_nom,
          adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
          partenaire: rdv.partenaire,
          motif: data.motif,
          message: data.message,
          date: maintenant,
          nb_photos: count ?? 0,
          zip_url: count ? lienDossierPhotos(rdv.public_token) : null,
        },
        idempotencyKey: `chantier-echec-${data.id}-${destinataire.toLowerCase()}-${Date.now()}`,
      });
      if (res.sent) envoyes.push(destinataire);
    }
    return { ok: true, envoyes, sansDonneur: !part?.email };
  });

/** Remet un chantier (échec, pause, date passée) à planifier : il revient dans le planning sans date fixée. */
export const remettreAPlanifier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rendezvous")
      .update({ statut: "planifie", date_a_confirmer: true, probleme: false, probleme_note: null, demarre_at: null, termine_at: null, chantier_valide: false })
      .eq("id", data.id)
      .is("termine_at", null);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Applique un programme de tournées : enregistre les nouvelles dates de passage. */
export const appliquerProgramme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { items: Array<{ id: string; date_debut: string }> }) =>
    z
      .object({
        items: z
          .array(z.object({ id: z.string().uuid(), date_debut: z.string().min(10).max(40) }))
          .min(1)
          .max(60),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    for (const item of data.items) {
      const { data: avant, error: lecture } = await context.supabase.from("rendezvous").select("date_debut, statut, termine_at, probleme, statut_facturation").eq("id", item.id).single();
      if (lecture) throw new Error(lecture.message);
      const date = new Date(item.date_debut).toISOString();
      const { error } = await context.supabase
        .from("rendezvous")
        .update({ date_debut: date, date_a_confirmer: false, ...repriseApresNouvelleDate(avant, date) })
        .eq("id", item.id);
      if (error) throw new Error(error.message);
    }
    return { ok: true, nb: data.items.length };
  });

/* ------------------------------------------------------------------ */
/* Bilan : chantiers réalisés (archives incluses) + photos de chantier */
/* ------------------------------------------------------------------ */

/**
 * Chantiers terminés / réalisés d'un mois donné (archivés compris) :
 * sert la vue « Nos chantiers réalisés » avec son bilan.
 * `mois` au format AAAA-MM ; vide = les 12 derniers mois.
 */
export const listChantiersRealises = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { mois?: string | null }) =>
    z
      .object({
        mois: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional()
          .nullable(),
      })
      .parse(raw ?? {}),
  )
  .handler(async ({ data, context }) => {
    let debut: Date;
    let fin: Date;
    if (data.mois) {
      const [y, m] = data.mois.split("-").map(Number) as [number, number];
      debut = new Date(Date.UTC(y, m - 1, 1));
      fin = new Date(Date.UTC(y, m, 1));
    } else {
      fin = new Date();
      fin.setUTCMonth(fin.getUTCMonth() + 1, 1);
      debut = new Date(fin);
      debut.setUTCMonth(debut.getUTCMonth() - 12);
    }

    const { data: rows, error } = await context.supabase
      .from("rendezvous")
      .select("*")
      .in("statut", ["termine", "realise"])
      .gte("date_debut", debut.toISOString())
      .lt("date_debut", fin.toISOString())
      .order("date_debut", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);

    const list = rows ?? [];
    return {
      chantiers: list,
      bilan: {
        nb: list.length,
        montant_ht: list.reduce((t, r) => t + Number(r.montant_ht ?? 0), 0),
        km: Math.round(list.reduce((t, r) => t + Number(r.distance_km ?? 0) * 2, 0)),
        valides: list.filter((r) => r.chantier_valide).length,
      },
    };
  });

/**
 * Programme plusieurs chantiers ensemble : le premier à la date choisie,
 * les suivants enchaînés (même journée) ou au lendemain matin en cas de nuitée.
 */
export const programmerEnsemble = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { ids: string[]; date_debut: string; nuitee?: boolean; technicien?: string | null }) =>
    z
      .object({
        ids: z.array(z.string().uuid()).min(1).max(6),
        date_debut: z.string().min(10).max(40),
        nuitee: z.boolean().default(false),
        technicien: z.string().max(120).nullable().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const depart = new Date(data.date_debut);
    if (Number.isNaN(depart.getTime())) throw new Error("Date de départ invalide.");
    const tourneeId = crypto.randomUUID();

    for (let i = 0; i < data.ids.length; i++) {
      const d = new Date(depart);
      if (i > 0) {
        if (data.nuitee) {
          d.setDate(d.getDate() + i);
          d.setHours(8, 30, 0, 0);
        } else {
          d.setHours(d.getHours() + i * 3);
        }
      }
      const id = data.ids[i];
      if (!id) continue;
      const { data: avant, error: lecture } = await context.supabase.from("rendezvous").select("date_debut, statut, termine_at, probleme, statut_facturation").eq("id", id).single();
      if (lecture) throw new Error(lecture.message);
      const { error } = await context.supabase
        .from("rendezvous")
        .update({
          date_debut: d.toISOString(),
          date_a_confirmer: false,
          statut: "confirme",
          tournee_id: tourneeId,
          tournee_ordre: i + 1,
          ...(data.technicien ? { technicien: data.technicien } : {}),
          ...repriseApresNouvelleDate(avant, d.toISOString(), "confirme"),
        })
        .eq("id", id);
      if (error) throw new Error(error.message);
    }
    return { ok: true, nb: data.ids.length, nuitee: data.nuitee, tournee_id: tourneeId };
  });

/* ------------------------------------------------------------------ *
 * Retour de travaux : photos essentielles + métrage réellement posé
 * ------------------------------------------------------------------ */

/** Photos exigées avant de pouvoir terminer un chantier. */
export const RETOUR_CATEGORIES_OBLIGATOIRES = [
  "borne_posee",
  "raccordement_borne",
  "mise_en_service",
  "tableau_electrique",
  "compteur_linky",
] as const;

/** En maintenance, seules les preuves avant intervention et de remise en service sont exigées. */
export const RETOUR_CATEGORIES_MAINTENANCE = [
  "etat_avant_maintenance",
  "mise_en_service",
] as const;

/** Photos utiles mais facultatives. */
export const RETOUR_CATEGORIES_OPTIONNELLES = [
  "cheminement_cable",
  "boite_derivation",
  "armoire",
  "vue_ensemble",
  "plaque_serie",
  "avant_emplacement",
  "avant_tableau",
  "avant_compteur",
  "avant_travaux",
  "autre",
] as const;

/** Liste imposée par ENSIO pour attester la conformité de chaque installation. */
export const RETOUR_CATEGORIES_ENSIO = [
  "ensio_av_tableau_ferme",
  "ensio_av_tableau_ouvert",
  "ensio_av_emplacement_borne",
  "ensio_tableau_ferme_etiquette",
  "ensio_tableau_ouvert",
  "ensio_alim_protections",
  "ensio_liaison_pe",
  "ensio_protections_refs",
  "ensio_cheminement_cable",
  "ensio_borne_ouverte_ensemble",
  "ensio_borne_ouverte_alim",
  "ensio_borne_ouverte_cable_info",
  "ensio_borne_fermee_face",
  "ensio_borne_fermee_gauche",
  "ensio_borne_fermee_droite",
  "ensio_simulateur_charge",
  "ensio_tension_sortie",
  "ensio_resistance_pe",
  "ensio_numero_serie",
  "ensio_carte_sim",
  "ensio_badges",
  "ensio_parametrages",
  "ensio_appel_supervision",
] as const;

/** ENSIO : photos à fournir seulement si la situation le demande. */
export const RETOUR_CATEGORIES_ENSIO_OPTION = [
  "ensio_tore_emplacement",
  "ensio_tore_connexions",
  "ensio_gaine_traversee",
  "ensio_sms_supervision",
  "ensio_etiquette_autel",
  "autre",
] as const;

export const RETOUR_CATEGORIES = [
  "verification_terre_avant",
  "etat_lieux_depart",
  "pv_signe",
  ...RETOUR_CATEGORIES_OBLIGATOIRES,
  ...RETOUR_CATEGORIES_MAINTENANCE,
  ...RETOUR_CATEGORIES_OPTIONNELLES,
  ...RETOUR_CATEGORIES_ENSIO,
  "ensio_tore_emplacement",
  "ensio_tore_connexions",
  "ensio_gaine_traversee",
  "ensio_sms_supervision",
  "ensio_etiquette_autel",
] as const;

export type RetourCategorie = (typeof RETOUR_CATEGORIES)[number];
const CATEGORIES_ACCEPTEES = new Set<string>([...RETOUR_CATEGORIES, ...CATEGORIES_TOTAL]);

export const RETOUR_CATEGORIES_LABELS: Record<string, string> = {
  verification_terre_avant: "Vérification de la terre avant travaux",
  etat_lieux_depart: "État des lieux avant départ",
  pv_signe: "PV à prendre en photo",
  borne_posee: "Borne posée / emplacement final",
  raccordement_borne: "Raccordement de la borne",
  mise_en_service: "Mise en service et essai",
  tableau_electrique: "Tableau électrique / protections",
  compteur_linky: "Compteur Linky (délestage)",
  etat_avant_maintenance: "État de la borne avant maintenance",
  cheminement_cable: "Cheminement du câble",
  boite_derivation: "Boîte de dérivation",
  armoire: "Armoire",
  vue_ensemble: "Vue d'ensemble",
  plaque_serie: "Plaque / numéro de série",
  avant_emplacement: "AVANT — Emplacement de la borne",
  avant_tableau: "AVANT — Tableau électrique",
  avant_compteur: "AVANT — Compteur",
  avant_travaux: "AVANT — État des lieux avant travaux",
  autre: "Autre",
  emplacement_borne: "Emplacement de la borne",
  emplacement_tableau: "Emplacement du tableau",
  ensio_av_tableau_ferme: "AVANT — Tableau électrique fermé",
  ensio_av_tableau_ouvert: "AVANT — Tableau électrique ouvert",
  ensio_av_emplacement_borne: "AVANT — Emplacement de la borne (dossier technique)",
  ensio_tableau_ferme_etiquette: "Tableau fermé avec étiquette « Borne de recharge »",
  ensio_tableau_ouvert: "Tableau électrique ouvert",
  ensio_alim_protections: "Connexion de l'alimentation des protections de borne",
  ensio_liaison_pe: "Connexion de la liaison PE dans le tableau",
  ensio_protections_refs: "Protections électriques (références lisibles)",
  ensio_tore_emplacement: "Emplacement du tore de mesure (si applicable)",
  ensio_tore_connexions: "Connexions du tore (couleurs du câble info)",
  ensio_cheminement_cable: "Cheminement du câble en tube ou en gaine",
  ensio_gaine_traversee: "Gaine en traversée de mur (si traversée)",
  ensio_borne_ouverte_ensemble: "Borne ouverte — vue d'ensemble",
  ensio_borne_ouverte_alim: "Borne ouverte — connexion de l'alimentation",
  ensio_borne_ouverte_cable_info: "Borne ouverte — connexion du câble info",
  ensio_borne_fermee_face: "Borne fermée, vue de face (alimentée)",
  ensio_borne_fermee_gauche: "Borne fermée, vue de gauche",
  ensio_borne_fermee_droite: "Borne fermée, vue de droite",
  ensio_simulateur_charge: "Borne avec simulateur en mode « Charge »",
  ensio_tension_sortie: "Relevé de tension en sortie (simulateur)",
  ensio_resistance_pe: "Relevé de résistance PE en sortie (simulateur)",
  ensio_numero_serie: "Numéro de série de la borne",
  ensio_carte_sim: "Numéro de la carte SIM",
  ensio_badges: "Numéro du ou des badges",
  ensio_parametrages: "Paramétrages (borne et délesteur)",
  ensio_appel_supervision: "Capture de l'appel à la supervision",
  ensio_sms_supervision: "Capture SMS avec la supervision (selon client)",
  ensio_etiquette_autel: "Étiquette de la poche plastique (bornes AUTEL)",
  ...LABELS_TOTAL,
};

/** Le donneur d'ordre est-il ENSIO ? */
export function estEnsio(partenaire?: string | null): boolean {
  return /ensio/i.test(partenaire ?? "");
}

export function categoriesRetourObligatoires(type?: string | null, partenaire?: string | null, reseauClient?: string | null): readonly RetourCategorie[] {
  if (type !== "maintenance" && estTotal(reseauClient)) return CATEGORIES_TOTAL_OBLIGATOIRES as unknown as RetourCategorie[];
  const categories = type === "maintenance" ? RETOUR_CATEGORIES_MAINTENANCE
    : estEnsio(partenaire) ? RETOUR_CATEGORIES_ENSIO : RETOUR_CATEGORIES_OBLIGATOIRES;
  return photoPvObligatoire(partenaire, reseauClient) ? [...categories, "pv_signe"] : categories;
}

export function categoriesRetourOptionnelles(type?: string | null, partenaire?: string | null, reseauClient?: string | null): readonly string[] {
  // Liste courte : seulement les photos réellement prises en complément, sans doublon des obligatoires.
  const principales = new Set<string>(categoriesRetourObligatoires(type, partenaire, reseauClient));
  if (type !== "maintenance" && estTotal(reseauClient)) return [...CATEGORIES_TOTAL_OPTIONNELLES, "pv_signe", "etat_lieux_depart", "autre"];
  const ordre: string[] = type === "maintenance"
    ? ["raccordement_borne", "tableau_electrique", "cheminement_cable", "plaque_serie"]
    : estEnsio(partenaire)
      ? ["ensio_tore_emplacement", "ensio_tore_connexions", "ensio_gaine_traversee", "ensio_sms_supervision", "ensio_etiquette_autel"]
      : ["avant_emplacement", "avant_tableau", "cheminement_cable", "vue_ensemble", "plaque_serie"];
  // L'emplacement PV est toujours proposé (installation et maintenance), facultatif hors règle ENSIO.
  const pv = principales.has("pv_signe") ? [] : ["pv_signe"];
  return [...(type === "maintenance" ? [] : ["verification_terre_avant"]), ...ordre.filter((c) => !principales.has(c)), ...pv, "etat_lieux_depart", "autre"];
}

/** Groupe visuel d'une catégorie de photo (couleur dans le retour de travaux). */
export function groupePhoto(cat: string): "avant" | "borne" | "tableau" | "essai" | "cable" | "autre" {
  if (cat.startsWith("avant_") || cat.startsWith("ensio_av_") || cat === "etat_avant_maintenance") return "avant";
  if (/borne|plaque|numero_serie|carte_sim|badges|etiquette_autel|vue_ensemble/.test(cat)) return "borne";
  if (/tableau|compteur|protections|liaison_pe|alim_protections|tore|derivation|armoire/.test(cat)) return "tableau";
  if (/mise_en_service|simulateur|tension|resistance|parametrages|supervision/.test(cat)) return "essai";
  if (/cheminement|gaine/.test(cat)) return "cable";
  return "autre";
}

const MAX_PHOTOS_CHANTIER = 40;

function decodePhoto(dataUrl: string): { bytes: Uint8Array; contentType: string } {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) throw new Error("Format d'image non supporté.");
  const contentType = match[1]!;
  const binary = atob(match[2]!);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  if (bytes.length > 3_500_000) throw new Error("Photo trop lourde.");
  return { bytes, contentType };
}

/** L'équipe dépose une photo de retour de travaux sur un chantier. */
export const uploadPhotoChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (raw: {
      rendezvous_id: string;
      categorie: string;
      data_url: string;
      legende?: string | null;
    }) =>
    z
      .object({
        rendezvous_id: z.string().uuid(),
        categorie: z.string().refine((c) => CATEGORIES_ACCEPTEES.has(c), "Catégorie inconnue"),
        data_url: z.string().max(4_500_000),
        legende: z.string().trim().max(160).optional().nullable(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { count } = await context.supabase
      .from("rendezvous_photos")
      .select("id", { count: "exact", head: true })
      .eq("rendezvous_id", data.rendezvous_id);
    if ((count ?? 0) >= MAX_PHOTOS_CHANTIER) throw new Error("Nombre de photos maximum atteint pour ce chantier.");

    const { bytes, contentType } = decodePhoto(data.data_url);
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const path = `${data.rendezvous_id}/${data.categorie}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const { error: upErr } = await context.supabase.storage
      .from("chantier-photos")
      .upload(path, bytes, { contentType, upsert: false });
    if (upErr) throw new Error("Envoi de la photo impossible.");

    const { error } = await context.supabase.from("rendezvous_photos").insert({
      rendezvous_id: data.rendezvous_id,
      path,
      source: "equipe",
      categorie: data.categorie,
      legende: data.legende ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true as const, path };
  });

/** Modifie seulement le commentaire, sans toucher au chantier ni à sa validation. */
export const modifierCommentairePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; rendezvous_id: string; legende: string }) =>
    z.object({ id: z.string().uuid(), rendezvous_id: z.string().uuid(), legende: z.string().trim().max(160) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("rendezvous_photos")
      .update({ legende: data.legende || null })
      .eq("id", data.id).eq("rendezvous_id", data.rendezvous_id).select("id, legende").maybeSingle();
    if (error) throw new Error("Enregistrement du commentaire impossible.");
    if (!row) throw new Error("Photo introuvable ou accès non autorisé.");
    return row;
  });

/** Supprime une photo de chantier (fichier + fiche). */
export const supprimerPhotoChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("rendezvous_photos")
      .select("id, path")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return { ok: true as const };
    // Une même image peut servir à plusieurs cases (ex. PV Total) : on ne supprime le fichier que s'il n'est plus utilisé.
    const { count } = await context.supabase.from("rendezvous_photos").select("id", { count: "exact", head: true })
      .eq("path", row.path).neq("id", data.id);
    if (!count) await context.supabase.storage.from("chantier-photos").remove([row.path]);
    const { error } = await context.supabase.from("rendezvous_photos").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Enregistre le métrage réellement posé et les observations de fin d'intervention. */
export const enregistrerRetourTravaux = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (raw: {
      id: string;
      metrage_inclus_m?: number | string | null;
      metrage_reel_m?: number | string | null;
      retour_observations?: string | null;
      retour_delestage?: boolean;
      retour_repartiteur?: boolean;
      type_pose?: string | null;
      maintenance_type?: string | null;
      retour_articles?: {
        code: string;
        libelle: string;
        quantite: number;
        prix_unitaire: number;
        unite?: string;
        tes?: boolean;
      }[];
      mettre_en_attente?: boolean;
      attente_motif?: string | null;
    }) =>
      z
        .object({
          id: z.string().uuid(),
          metrage_inclus_m: num(0, 10000, 15),
          metrage_reel_m: num(0, 10000, 0),
          retour_observations: z.string().trim().max(4000).optional().nullable(),
          retour_delestage: z.boolean().default(false),
          retour_repartiteur: z.boolean().optional(),
          type_pose: z.string().trim().max(80).optional().nullable(),
          maintenance_type: z
            .enum(["probleme_installation", "mise_en_service", "remise_en_etat", "remplacement_borne"])
            .optional()
            .nullable(),
          retour_articles: z
            .array(
              z.object({
                code: z.string().trim().min(1).max(80),
                libelle: z.string().trim().min(1).max(300),
                quantite: z.number().positive().max(10000),
                prix_unitaire: z.number().min(0).max(100000),
                unite: z.string().trim().max(40).optional(),
                tes: z.boolean().optional(),
              }),
            )
            .max(40)
            .optional(),
          mettre_en_attente: z.boolean().optional(),
          attente_motif: z.string().trim().max(500).optional().nullable(),
        })
        .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        metrage_inclus_m: data.metrage_inclus_m,
        metrage_reel_m: data.metrage_reel_m,
        metrage_m: data.metrage_reel_m || undefined,
        retour_observations: data.retour_observations ?? null,
        retour_delestage: data.retour_delestage,
        ...(data.retour_repartiteur === undefined ? {} : { retour_repartiteur: data.retour_repartiteur }),
        ...(data.maintenance_type === undefined ? {} : { maintenance_type: data.maintenance_type }),
        ...(data.retour_articles === undefined ? {} : { retour_articles: data.retour_articles }),
        ...(data.mettre_en_attente
          ? {
              statut: "en_pause",
              probleme: true,
              probleme_note: data.attente_motif?.trim() || data.retour_observations?.trim() || "Travaux partiellement réalisés",
            }
          : {}),
        retour_complete_at: new Date().toISOString(),
        ...(data.type_pose ? { type_pose: data.type_pose } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    const supplement = Math.max(0, (data.metrage_reel_m || 0) - (data.metrage_inclus_m || 0));
    return { ok: true as const, supplement_m: supplement };
  });

/** Photos d'un chantier (déposées par l'équipe ou par le partenaire) : URLs signées. */
export const listPhotosChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { rendezvous_id: string }) =>
    z.object({ rendezvous_id: z.string().uuid() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase
      .from("rendezvous_photos")
      .select("id, path, source, legende, categorie, created_at")
      .eq("rendezvous_id", data.rendezvous_id)
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    const list = rows ?? [];
    if (!list.length) return [];
    const { data: signed } = await context.supabase.storage
      .from("chantier-photos")
      .createSignedUrls(
        list.map((p) => p.path),
        60 * 60,
      );
    return list.map((p, i) => ({ ...p, url: signed?.[i]?.signedUrl ?? null }));
  });

/* ------------------------------------------------------------------ *
 * Facturation des chantiers terminés : échéances, retards, métrages
 * ------------------------------------------------------------------ */

/** Statuts de suivi de règlement d'un chantier. */
export const FACTU_STATUTS = ["a_facturer", "facture", "paye"] as const;

/**
 * Tableau « Chantiers terminés à facturer » :
 * chantiers terminés/réalisés avec leur échéance de règlement, le retard
 * éventuel, le métrage de câble posé et le nombre de bornes du mois.
 */
export const getSuiviFacturation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { mois?: string | null }) =>
    z
      .object({
        mois: z
          .string()
          .regex(/^\d{4}-\d{2}$/)
          .optional()
          .nullable(),
      })
      .parse(raw ?? {}),
  )
  .handler(async ({ data, context }) => {
    const now = new Date();
    const mois = data.mois ?? now.toISOString().slice(0, 7);
    const [y, m] = mois.split("-").map(Number) as [number, number];
    const debutMois = new Date(Date.UTC(y, m - 1, 1));
    const finMois = new Date(Date.UTC(y, m, 1));

    // Tous les chantiers terminés non encore payés (toutes périodes) + ceux du mois.
    const { data: rows, error } = await context.supabase
      .from("rendezvous")
      .select(
        "id, titre, designation, client_nom, client_email, client_telephone, adresse, cp_ville, partenaire, partenaire_id, origine, date_debut, termine_at, montant_ht, tva_pct, statut, statut_facturation, delai_paiement_jours, echeance_paiement, facture_envoyee_at, paye_at, metrage_inclus_m, metrage_reel_m, metrage_m, puissance_borne, montant_propose_ht, montant_propose_note, montant_propose_at, montant_propose_par, montant_valide_at",
      )
      .in("statut", ["termine", "realise"])
      .order("echeance_paiement", { ascending: true, nullsFirst: false })
      .limit(600);
    if (error) throw new Error(error.message);

    const list = rows ?? [];
    const aujourdhui = now.toISOString().slice(0, 10);

    // Sous-traitance : la facture part au partenaire. Chantier direct : au client final.
    const partenaireIds = [...new Set(list.map((r) => r.partenaire_id).filter(Boolean))] as string[];
    const partenairesMap = new Map<string, { nom: string; email: string | null }>();
    if (partenaireIds.length > 0) {
      const { data: parts } = await context.supabase
        .from("partenaires")
        .select("id, nom, email")
        .in("id", partenaireIds);
      for (const p of parts ?? []) partenairesMap.set(p.id, { nom: p.nom, email: p.email });
    }

    const enrichis = list.map((r) => {
      const echeance = r.echeance_paiement ?? null;
      const enRetard =
        r.statut_facturation !== "paye" && Boolean(echeance) && echeance! < aujourdhui;
      const joursRestants = echeance
        ? Math.round(
            (new Date(`${echeance}T00:00:00Z`).getTime() -
              new Date(`${aujourdhui}T00:00:00Z`).getTime()) /
              86_400_000,
          )
        : null;
      const inclus = Number(r.metrage_inclus_m ?? metrageInclusDefaut(r.partenaire));
      const reel = r.metrage_reel_m == null ? null : Number(r.metrage_reel_m);
      const part = r.partenaire_id ? partenairesMap.get(r.partenaire_id) : undefined;
      const sousTraitance = r.origine === "sous_traitance" || Boolean(r.partenaire_id);
      return {
        ...r,
        en_retard: enRetard,
        jours_restants: joursRestants,
        supplement_m: reel == null ? null : Math.max(0, reel - inclus),
        facturer_a: (sousTraitance ? "partenaire" : "client") as "partenaire" | "client",
        destinataire_nom: sousTraitance ? (part?.nom ?? r.partenaire ?? null) : r.client_nom,
        destinataire_email: sousTraitance ? (part?.email ?? null) : (r.client_email ?? null),
      };
    });

    const encours = enrichis.filter((r) => r.statut_facturation !== "paye");
    const duMois = enrichis.filter((r) => {
      const ref = r.termine_at ?? r.date_debut;
      return ref >= debutMois.toISOString() && ref < finMois.toISOString();
    });

    const somme = (arr: typeof enrichis, f: (r: (typeof enrichis)[number]) => number) =>
      arr.reduce((t, r) => t + f(r), 0);

    return {
      mois,
      chantiers: enrichis,
      totaux: {
        a_facturer_nb: encours.filter((r) => r.statut_facturation === "a_facturer").length,
        a_facturer_ht: somme(
          encours.filter((r) => r.statut_facturation === "a_facturer"),
          (r) => Number(r.montant_ht ?? 0),
        ),
        facture_nb: encours.filter((r) => r.statut_facturation === "facture").length,
        facture_ht: somme(
          encours.filter((r) => r.statut_facturation === "facture"),
          (r) => Number(r.montant_ht ?? 0),
        ),
        retard_nb: encours.filter((r) => r.en_retard).length,
        retard_ht: somme(
          encours.filter((r) => r.en_retard),
          (r) => Number(r.montant_ht ?? 0),
        ),
        a_valider_nb: enrichis.filter(
          (r) => r.montant_propose_ht != null && r.montant_valide_at == null,
        ).length,
      },
      mois_totaux: {
        nb: duMois.length,
        ht: somme(duMois, (r) => Number(r.montant_ht ?? 0)),
        paye_ht: somme(
          duMois.filter((r) => r.statut_facturation === "paye"),
          (r) => Number(r.montant_ht ?? 0),
        ),
        metrage_reel_m: somme(duMois, (r) => Number(r.metrage_reel_m ?? r.metrage_m ?? 0)),
        metrage_supplement_m: somme(duMois, (r) => Number(r.supplement_m ?? 0)),
        bornes: duMois.length,
      },
    };
  });

/** Met à jour le suivi de règlement d'un chantier (statut, délai, échéance). */
export const updateSuiviPaiement = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (raw: {
      id: string;
      statut_facturation?: "a_facturer" | "facture" | "paye";
      delai_paiement_jours?: number | string | null;
      echeance_paiement?: string | null;
      montant_ht?: number | string | null;
      metrage_reel_m?: number | string | null;
    }) =>
      z
        .object({
          id: z.string().uuid(),
          statut_facturation: z.enum(FACTU_STATUTS).optional(),
          delai_paiement_jours: num(0, 365, 30).optional(),
          echeance_paiement: z
            .preprocess(
              (v) => (typeof v === "string" && v.trim() === "" ? null : v),
              z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
            )
            .optional(),
          montant_ht: num(0, 1_000_000, 0).optional(),
          metrage_reel_m: num(0, 10000, 0).optional(),
        })
        .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const patch: {
      montant_ht?: number;
      metrage_reel_m?: number;
      metrage_m?: number;
      delai_paiement_jours?: number;
      echeance_paiement?: string | null;
      statut_facturation?: string;
      facture_envoyee_at?: string | null;
      paye_at?: string | null;
      archive?: boolean;
      archive_at?: string | null;
    } = {};
    if (data.montant_ht !== undefined) patch.montant_ht = data.montant_ht;
    if (data.metrage_reel_m !== undefined) {
      patch.metrage_reel_m = data.metrage_reel_m;
      patch.metrage_m = data.metrage_reel_m;
    }
    if (data.delai_paiement_jours !== undefined) patch.delai_paiement_jours = data.delai_paiement_jours;
    if (data.echeance_paiement !== undefined) patch.echeance_paiement = data.echeance_paiement;

    if (data.statut_facturation) {
      patch.statut_facturation = data.statut_facturation;
      const maintenant = new Date();
      if (data.statut_facturation === "facture") {
        patch.facture_envoyee_at = maintenant.toISOString();
        patch.paye_at = null;
        patch.archive = true;
        patch.archive_at = maintenant.toISOString();
        // L'échéance court à partir de la facture si elle n'est pas fixée à la main.
        if (data.echeance_paiement === undefined) {
          const { data: rdv } = await context.supabase
            .from("rendezvous")
            .select("delai_paiement_jours, echeance_paiement")
            .eq("id", data.id)
            .maybeSingle();
          const delai = Number(data.delai_paiement_jours ?? rdv?.delai_paiement_jours ?? 30);
          const ech = new Date(maintenant);
          ech.setDate(ech.getDate() + delai);
          patch.echeance_paiement = ech.toISOString().slice(0, 10);
        }
      } else if (data.statut_facturation === "paye") {
        patch.paye_at = maintenant.toISOString();
        patch.archive = true;
        patch.archive_at = maintenant.toISOString();
      } else {
        patch.paye_at = null;
        patch.archive = false;
        patch.archive_at = null;
      }
    }

    const { error } = await context.supabase.from("rendezvous").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

/** Accepte ou refuse le montant révisé proposé par le partenaire. */
export const validerMontantPropose = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; accepter: boolean }) =>
    z.object({ id: z.string().uuid(), accepter: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("id, montant_propose_ht")
      .eq("id", data.id)
      .single();
    if (readErr) throw new Error(readErr.message);
    if (rdv.montant_propose_ht == null) throw new Error("Aucun montant proposé sur ce chantier.");

    const patch: {
      montant_ht?: number;
      montant_valide_at?: string | null;
      montant_propose_ht?: number | null;
      montant_propose_note?: string | null;
      montant_propose_at?: string | null;
      montant_propose_par?: string | null;
    } = data.accepter
      ? {
          montant_ht: Number(rdv.montant_propose_ht),
          montant_valide_at: new Date().toISOString(),
        }
      : {
          montant_propose_ht: null,
          montant_propose_note: null,
          montant_propose_at: null,
          montant_propose_par: null,
          montant_valide_at: null,
        };
    const { error } = await context.supabase.from("rendezvous").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const, accepte: data.accepter };
  });

/** Numérotation séquentielle des factures (F-AAAA-NNNN). */
async function nextFactureNumero(supabase: { from: (t: string) => any }, prefix: string) {
  const { data } = await supabase
    .from("factures")
    .select("numero")
    .like("numero", `${prefix}%`)
    .order("numero", { ascending: false })
    .limit(1);
  const last = data?.[0]?.numero ? Number(String(data[0].numero).slice(prefix.length)) : 0;
  return `${prefix}${String((Number.isFinite(last) ? last : 0) + 1).padStart(4, "0")}`;
}

/**
 * Crée la facture d'un chantier terminé vers le bon destinataire :
 * le partenaire quand le chantier vient de la sous-traitance,
 * le client final quand nous l'avons obtenu nous-mêmes.
 */
export const creerFactureChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; client_cle?: string | null }) =>
    z.object({ id: z.string().uuid(), client_cle: z.string().regex(/^[pd]-[0-9a-f-]{36}$/).nullable().optional() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error } = await context.supabase
      .from("rendezvous")
      .select(
        "id, titre, designation, client_nom, client_email, client_telephone, adresse, cp_ville, partenaire, partenaire_id, origine, montant_ht, tva_pct, delai_paiement_jours, metrage_inclus_m, metrage_reel_m, puissance_borne, statut, statut_facturation, termine_at",
      )
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    if (rdv.statut !== "termine" && rdv.statut !== "realise") {
      throw new Error("Le chantier doit être terminé avant d'être facturé.");
    }
    const montantHt = Number(rdv.montant_ht ?? 0);
    if (montantHt <= 0) throw new Error("Renseignez d'abord le montant HT du chantier.");

    let partenaire: {
      nom: string;
      email: string | null;
      delai_paiement_jours: number | null;
      raison_sociale: string | null;
      adresse: string | null;
      cp_ville: string | null;
      pays: string | null;
      siret: string | null;
      tva_intracom: string | null;
      telephone: string | null;
    } | null = null;
    if (rdv.partenaire_id) {
      const { data: p } = await context.supabase
        .from("partenaires")
        .select(
          "nom, email, delai_paiement_jours, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom, telephone",
        )
        .eq("id", rdv.partenaire_id)
        .maybeSingle();
      partenaire = p ?? null;
    }
    // Chantier lié seulement par le nom écrit (accents, espaces, fautes de frappe tolérés).
    if (!partenaire?.adresse && rdv.partenaire?.trim()) {
      const norm = (x: string | null) => (x ?? "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      const dist = (x: string, y: string) => {
        const d = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
        for (let j = 1; j <= y.length; j++) d[0][j] = j;
        for (let i = 1; i <= x.length; i++)
          for (let j = 1; j <= y.length; j++)
            d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
        return d[x.length][y.length];
      };
      const cible = norm(rdv.partenaire);
      const { data: tous } = await context.supabase
        .from("partenaires")
        .select("nom, email, delai_paiement_jours, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom, telephone")
        .not("adresse", "is", null);
      const trouve = (tous ?? []).find((p) =>
        [p.nom, p.raison_sociale].some((n) => { const v = norm(n); return v && (v === cible || dist(v, cible) <= 2); }),
      );
      if (trouve) partenaire = trouve;
    }
    const sousTraitance = Boolean(data.client_cle) || rdv.origine === "sous_traitance" || Boolean(rdv.partenaire_id);

    // Si l'adresse manque sur la fiche partenaire, on la reprend de la fiche société (donneurs d'ordre).
    const nomRecherche = (partenaire?.nom || rdv.partenaire || "").trim();
    if (sousTraitance && !partenaire?.adresse && nomRecherche) {
      const { data: d } = await context.supabase
        .from("donneurs_ordre")
        .select("nom, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom, charge_affaires_email, delai_paiement_jours")
        .ilike("nom", nomRecherche)
        .maybeSingle();
      if (d?.adresse) {
        partenaire = {
          nom: partenaire?.nom ?? d.nom,
          email: partenaire?.email ?? d.charge_affaires_email ?? null,
          delai_paiement_jours: partenaire?.delai_paiement_jours ?? d.delai_paiement_jours ?? null,
          raison_sociale: partenaire?.raison_sociale || d.raison_sociale,
          adresse: d.adresse,
          cp_ville: partenaire?.cp_ville || d.cp_ville,
          pays: partenaire?.pays || d.pays,
          siret: partenaire?.siret || d.siret,
          tva_intracom: partenaire?.tva_intracom || d.tva_intracom,
          telephone: partenaire?.telephone ?? null,
        };
      }
    }

    // Entreprise choisie à la main (partenaire ou fiche société du donneur d'ordre).
    if (data.client_cle) {
      const cid = data.client_cle.slice(2);
      if (data.client_cle.startsWith("p-")) {
        const { data: p } = await context.supabase.from("partenaires")
          .select("nom, email, telephone, delai_paiement_jours, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom")
          .eq("id", cid).maybeSingle();
        if (p) partenaire = p as typeof partenaire;
      } else {
        const { data: d } = await context.supabase.from("donneurs_ordre")
          .select("nom, raison_sociale, adresse, cp_ville, pays, siret, tva_intracom, charge_affaires_email, charge_affaires_telephone, delai_paiement_jours")
          .eq("id", cid).maybeSingle();
        if (d) partenaire = {
          nom: d.nom, email: d.charge_affaires_email, telephone: d.charge_affaires_telephone,
          delai_paiement_jours: d.delai_paiement_jours, raison_sociale: d.raison_sociale, adresse: d.adresse,
          cp_ville: d.cp_ville, pays: d.pays, siret: d.siret, tva_intracom: d.tva_intracom,
        } as typeof partenaire;
      }
    }
    const destinataireNom = sousTraitance
      ? (partenaire?.raison_sociale || partenaire?.nom || rdv.partenaire || "Partenaire")
      : rdv.client_nom;
    if (sousTraitance && !partenaire?.adresse) {
      throw new Error(
        `Adresse du siège manquante pour « ${destinataireNom} ». Ouvrez Partenaires, complétez son adresse, puis relancez la facturation.`,
      );
    }
    const destinataireEmail = sousTraitance ? (partenaire?.email ?? null) : rdv.client_email;

    const today = new Date();
    const delai = Number(rdv.delai_paiement_jours ?? partenaire?.delai_paiement_jours ?? 30);
    const echeance = new Date(today);
    echeance.setDate(echeance.getDate() + delai);
    const numero = await nextFactureNumero(context.supabase as any, `F-${today.getFullYear()}-`);

    const tva = Number(rdv.tva_pct ?? 20);
    const totalTva = Math.round(montantHt * (tva / 100) * 100) / 100;
    const chantierLieu = [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", ");
    const objet = sousTraitance
      ? `Sous-traitance IRVE — ${rdv.designation || rdv.titre || "intervention"}${
          rdv.client_nom ? ` (client final : ${rdv.client_nom})` : ""
        }`
      : rdv.designation || rdv.titre || "Installation borne de recharge";

    const inclus = Number(rdv.metrage_inclus_m ?? metrageInclusDefaut(rdv.partenaire));
    const reel = rdv.metrage_reel_m == null ? null : Number(rdv.metrage_reel_m);
    const supplement = reel == null ? 0 : Math.max(0, reel - inclus);
    const description = [
      chantierLieu ? `Chantier : ${chantierLieu}` : null,
      rdv.puissance_borne ? `Borne ${rdv.puissance_borne}` : null,
      reel == null ? null : `Câble posé ${reel} m (forfait ${inclus} m${supplement > 0 ? `, +${supplement} m` : ""})`,
      rdv.termine_at ? `Travaux terminés le ${new Date(rdv.termine_at).toLocaleDateString("fr-FR")}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const { data: facture, error: insertError } = await context.supabase
      .from("factures")
      .insert({
        numero,
        date_emission: today.toISOString().slice(0, 10),
        date_echeance: echeance.toISOString().slice(0, 10),
        client_nom: destinataireNom,
        client_email: destinataireEmail,
        client_telephone: sousTraitance ? (partenaire?.telephone ?? null) : rdv.client_telephone,
        client_adresse: sousTraitance ? partenaire?.adresse : rdv.adresse,
        client_cp_ville: sousTraitance
          ? [partenaire?.cp_ville, partenaire?.pays && partenaire.pays !== "France" ? partenaire.pays : null]
              .filter(Boolean)
              .join(" — ") || null
          : rdv.cp_ville,
        objet,
        remise_pct: 0,
        acompte_pct: 0,
        conditions_paiement: `Règlement à ${delai} jours`,
        notes: sousTraitance
          ? [
              partenaire?.siret ? `SIRET client : ${partenaire.siret}` : null,
              partenaire?.tva_intracom ? `TVA intracommunautaire : ${partenaire.tva_intracom}` : null,
              chantierLieu ? `Chantier réalisé : ${chantierLieu}` : null,
            ]
              .filter(Boolean)
              .join(" · ") || null
          : null,
        statut: "brouillon",
        total_ht_brut: montantHt,
        total_remise: 0,
        total_ht: montantHt,
        total_tva: totalTva,
        total_ttc: Math.round((montantHt + totalTva) * 100) / 100,
        created_by: context.userId,
      })
      .select("id, numero")
      .single();
    if (insertError) throw new Error(insertError.message);

    const { error: itemError } = await context.supabase.from("facture_items").insert({
      facture_id: facture.id,
      libelle: objet,
      description: description || null,
      quantite: 1,
      prix_unitaire: montantHt,
      tva,
      ordre: 1,
    });
    if (itemError) throw new Error(itemError.message);

    await context.supabase
      .from("rendezvous")
      .update({
        statut_facturation: "facture",
        facture_envoyee_at: today.toISOString(),
        echeance_paiement: echeance.toISOString().slice(0, 10),
        delai_paiement_jours: delai,
      })
      .eq("id", rdv.id);

    return {
      id: facture.id as string,
      numero: facture.numero as string,
      destinataire: destinataireNom,
      facturer_a: (sousTraitance ? "partenaire" : "client") as "partenaire" | "client",
    };
  });


/** Affecte un intervenant à un chantier (depuis la carte) et recalcule le trajet par la route. */
export const affecterTechnicien = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; technicien: string | null }) =>
    z.object({ id: z.string().uuid(), technicien: z.string().trim().max(160).nullable() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { data: rdv, error: e1 } = await context.supabase
      .from("rendezvous").select("lat, lng").eq("id", data.id).single();
    if (e1) throw new Error(e1.message);
    const tech = technicienByNom(data.technicien);
    const trajet =
      rdv.lat != null && rdv.lng != null
        ? await trajetDepuisBase(Number(rdv.lat), Number(rdv.lng), tech ? { lat: tech.lat, lng: tech.lng } : undefined)
        : null;
    const { error } = await context.supabase
      .from("rendezvous")
      .update({
        technicien: tech?.nom ?? data.technicien,
        ...(trajet ? { distance_km: trajet.distance_km, duree_trajet_min: trajet.duree_trajet_min } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Bascule rapide des options chantier (répartiteur, métrage, donneur d'ordre) depuis la carte planning. */
export const majOptionsChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string; retour_repartiteur?: boolean; metrage_m?: number; partenaire?: string | null; nature_dossier?: NatureIntervention | null; checklist_materiel?: Record<string, boolean>; probleme?: boolean; probleme_note?: string | null; receptionne?: boolean }) =>
    z
      .object({
        id: z.string().uuid(),
        receptionne: z.boolean().optional(),
        retour_repartiteur: z.boolean().optional(),
        metrage_m: z.number().min(0).max(10000).optional(),
        partenaire: z.string().max(160).nullable().optional(),
        nature_dossier: z.enum(NATURES_INTERVENTION).optional().nullable(),
        checklist_materiel: z.record(z.string().max(40), z.boolean()).optional(),
        probleme: z.boolean().optional(),
        probleme_note: z.string().max(500).nullable().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data, context }) => {
    const patch: { retour_repartiteur?: boolean; metrage_m?: number; metrage_reel_m?: number; partenaire?: string | null; origine?: string; nature_dossier?: NatureIntervention | null; checklist_materiel?: Record<string, boolean>; probleme?: boolean; probleme_note?: string | null; receptionne_at?: string | null } = {};
    if (data.receptionne !== undefined) {
      if (data.receptionne) {
        // Réception uniquement une fois la commande du donneur d'ordre reçue.
        const { chantiersAvecCommande, MESSAGE_SANS_COMMANDE } = await import("./commande-chantier");
        if (!(await chantiersAvecCommande(context.supabase, [data.id])).has(data.id)) throw new Error(MESSAGE_SANS_COMMANDE);
      }
      patch.receptionne_at = data.receptionne ? new Date().toISOString() : null;
    }
    if (data.retour_repartiteur !== undefined) patch.retour_repartiteur = data.retour_repartiteur;
    if (data.nature_dossier !== undefined) patch.nature_dossier = data.nature_dossier;
    if (data.checklist_materiel !== undefined) patch.checklist_materiel = data.checklist_materiel;
    if (data.probleme !== undefined) {
      patch.probleme = data.probleme;
      if (!data.probleme) patch.probleme_note = null;
    }
    if (data.probleme_note !== undefined) patch.probleme_note = data.probleme_note?.trim() ? data.probleme_note.trim() : null;
    if (data.metrage_m !== undefined) {
      patch.metrage_m = data.metrage_m;
      // Décocher « métrage > forfait » doit aussi plafonner le métrage réel, sinon le surplus reste facturé.
      const { data: cur } = await context.supabase.from("rendezvous").select("metrage_reel_m").eq("id", data.id).maybeSingle();
      if (cur?.metrage_reel_m != null && Number(cur.metrage_reel_m) > data.metrage_m) patch.metrage_reel_m = data.metrage_m;
    }
    if (data.partenaire !== undefined) {
      patch.partenaire = data.partenaire?.trim() ? data.partenaire.trim() : null;
      patch.origine = patch.partenaire ? "sous_traitance" : "direct";
    }
    const { error } = await context.supabase.from("rendezvous").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Indique si un PV a été rempli et signé dans l'application pour ce chantier. */
export const pvSigneChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: pvRows } = await context.supabase
      .from("rapport_remplis")
      .select("signed_at, signature_client")
      .eq("rendezvous_id", data.id);
    const { data: cri } = await context.supabase
      .from("cri_total")
      .select("signature_client")
      .eq("rendezvous_id", data.id)
      .maybeSingle();
    const rapportSigne = (pvRows ?? []).some((r) => r.signed_at || r.signature_client);
    const totalSigne = !!cri?.signature_client;
    return {
      signe: rapportSigne || totalSigne,
      // Quel PV ouvrir depuis le retour travaux.
      source: (totalSigne ? "total" : rapportSigne ? "rapport" : null) as "total" | "rapport" | null,
    };
  });

/** Réception groupée (point client) : ne change ni le statut opérationnel ni la facturation. */
export const receptionnerChantiers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { ids: string[]; receptionne: boolean }) =>
    z.object({ ids: z.array(z.string().uuid()).min(1).max(200), receptionne: z.boolean() }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const q = context.supabase.from("rendezvous");
    let ids = data.ids;
    let sansCommande = 0;
    if (data.receptionne) {
      // Réception uniquement une fois la commande du donneur d'ordre reçue.
      const { chantiersAvecCommande, MESSAGE_SANS_COMMANDE } = await import("./commande-chantier");
      const ok = await chantiersAvecCommande(context.supabase, data.ids);
      ids = data.ids.filter((id) => ok.has(id));
      sansCommande = data.ids.length - ids.length;
      if (!ids.length) throw new Error(MESSAGE_SANS_COMMANDE);
    }
    // Une date de réception déjà posée est conservée : on ne la réécrit jamais.
    const { data: rows, error } = data.receptionne
      ? await q.update({ receptionne_at: new Date().toISOString() }).in("id", ids).is("receptionne_at", null).select("id")
      : await q.update({ receptionne_at: null }).in("id", ids).select("id");
    if (error) throw new Error(error.message);
    return { nb: rows?.length ?? 0, sansCommande };
  });

/**
 * Annule la validation d'un chantier terminé par erreur (tant qu'il n'est pas facturé) :
 * le chantier repasse en « en_cours » pour corriger les photos et revalider.
 */
export const annulerValidationChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("id, statut, termine_at")
      .eq("id", data.id)
      .single();
    if (readErr || !rdv) throw new Error("Chantier introuvable.");
    const { data: att } = await context.supabase
      .from("attachements_travaux")
      .select("id, facture_id, statut")
      .eq("rendezvous_id", data.id);
    if ((att ?? []).some((a) => a.facture_id || a.statut === "facture" || a.statut === "paye")) {
      throw new Error("Un attachement déjà facturé est lié à ce chantier : utilisez plutôt « Nouveau passage / TS ».");
    }
    const { error } = await context.supabase
      .from("rendezvous")
      .update({ statut: "en_cours", termine_at: null, retour_complete_at: null, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/**
 * Crée un nouveau passage / TS pré-rempli depuis un chantier déjà terminé,
 * sans mélanger les photos ni renvoyer les anciens retours de travaux.
 */
export const creerNouveauPassageChantier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: { id: string }) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: rdv, error: readErr } = await context.supabase
      .from("rendezvous")
      .select("client_nom, client_telephone, client_email, adresse, cp_ville, titre, designation, type, origine, partenaire, partenaire_id, reseau_client, notes, nature_dossier, type_pose")
      .eq("id", data.id)
      .single();
    if (readErr || !rdv) throw new Error("Chantier introuvable.");
    const demain = new Date(Date.now() + 24 * 60 * 60 * 1000);
    demain.setHours(8, 0, 0, 0);
    const baseDesignation = (rdv.designation ?? rdv.titre ?? "Intervention").trim();
    const designation = /^TS\s*\/\s*2e passage/i.test(baseDesignation) ? baseDesignation : `TS / 2e passage — ${baseDesignation}`;
    const { data: cree, error } = await context.supabase
      .from("rendezvous")
      .insert({
        user_id: context.userId,
        client_nom: rdv.client_nom,
        client_telephone: rdv.client_telephone,
        client_email: rdv.client_email,
        adresse: rdv.adresse,
        cp_ville: rdv.cp_ville,
        titre: designation,
        designation,
        type: rdv.type ?? "installation",
        origine: rdv.origine ?? "sous_traitance",
        partenaire: rdv.partenaire,
        partenaire_id: rdv.partenaire_id,
        reseau_client: rdv.reseau_client,
        notes: rdv.notes,
        nature_dossier: rdv.nature_dossier,
        type_pose: rdv.type_pose,
        date_debut: demain.toISOString(),
        date_a_confirmer: true,
        statut: "planifie",
      })
      .select("id")
      .single();
    if (error || !cree) throw new Error(error?.message ?? "Impossible de créer le nouveau passage.");
    return { id: cree.id };
  });
