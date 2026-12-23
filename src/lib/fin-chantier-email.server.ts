import { minutesTravaillees } from "@/lib/planning-terrain";
import { metrageInclusDefaut } from "@/lib/metrage-inclus";
import { normaliserArticlesRetour, TYPES_MAINTENANCE } from "@/lib/pre-attachement";

const baseSite = () => (process.env["PUBLIC_SITE_URL"]?.trim() || "https://www.irvetechnologie.fr").replace(/\/$/, "");

/** Lien public et unique du dossier photos d'un chantier (archive ZIP). */
export function lienDossierPhotos(token: string): string {
  return `${baseSite()}/api/public/retour/${token}.zip`;
}

/** Lien public du dernier PV signé du chantier (page client avec téléchargement PDF), null si aucun. */
export async function lienPvSigne(supabase: any, rendezvousId: string): Promise<string | null> {
  const { data } = await supabase
    .from("rapport_remplis")
    .select("public_token")
    .eq("rendezvous_id", rendezvousId)
    .not("signed_at", "is", null)
    .order("signed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data?.public_token) return null;
  return `${baseSite()}/rapport-donneur/${data.public_token}`;
}

/** Destinataires dédupliqués (sans tenir compte de la casse), dans l'ordre fourni. */
export function destinatairesUniques(emails: (string | null | undefined)[]): string[] {
  const vus = new Set<string>();
  return emails
    .map((e) => e?.trim())
    .filter((e): e is string => !!e && !vus.has(e.toLowerCase()) && !!vus.add(e.toLowerCase()));
}

/**
 * Email « chantier terminé » : donneur d'ordre (email + copie de sa fiche), client, équipe,
 * puis copie séparée à l'entreprise du technicien affecté. Chaque envoi est individuel :
 * le donneur d'ordre ne voit ni cette adresse ni le nom de cette entreprise — seul le
 * prénom/nom du technicien figure dans l'email. Ne modifie jamais le chantier.
 */
export async function envoyerFinChantier(
  supabase: any,
  id: string,
  opts: { renvoi?: boolean; destinataire?: string } = {},
): Promise<string[]> {
  const { data: rdv, error } = await supabase
    .from("rendezvous")
    .select(
      "id, public_token, client_nom, client_email, adresse, cp_ville, titre, designation, type, nature_dossier, maintenance_type, puissance_borne, phase_installation, type_pose, partenaire, partenaire_id, mission_technicien_id, temps_travail_secondes, travail_repris_at, temps_suivi_depuis, demarre_at, termine_at, metrage_inclus_m, metrage_reel_m, retour_observations, retour_delestage, retour_repartiteur, retour_articles",
    )
    .eq("id", id)
    .single();
  if (error) throw new Error(error.message);
  if (!rdv.termine_at) throw new Error("Ce chantier n'est pas encore terminé.");

  const { data: photosRows } = await supabase.from("rendezvous_photos").select("path").eq("rendezvous_id", id).limit(1);
  let part: { email: string | null; email_copie: string | null } | null = null;
  if (rdv.partenaire_id) {
    part = (await supabase.from("partenaires").select("email, email_copie").eq("id", rdv.partenaire_id).maybeSingle()).data;
  } else if (rdv.partenaire?.trim()) {
    part = (await supabase.from("partenaires").select("email, email_copie").ilike("nom", rdv.partenaire.trim()).limit(1).maybeSingle()).data;
  }
  let tech: { nom: string | null; email_copie: string | null } | null = null;
  if (rdv.mission_technicien_id) {
    tech = (await supabase.from("mission_techniciens").select("nom, email_copie").eq("id", rdv.mission_technicien_id).maybeSingle()).data;
  }

  const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
  const { COMPANY } = await import("@/lib/company");
  const destinataires = destinatairesUniques([
    opts.destinataire?.trim() || part?.email,
    part?.email_copie,
    opts.destinataire ? null : rdv.client_email,
    COMPANY.email,
    tech?.email_copie,
  ]);

  const fin = new Date(rdv.termine_at);
  const inclus = Number(rdv.metrage_inclus_m ?? metrageInclusDefaut(rdv.partenaire));
  const reel = rdv.metrage_reel_m == null ? null : Number(rdv.metrage_reel_m);
  const templateData = {
    client_nom: rdv.client_nom,
    adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
    objet: rdv.designation || rdv.titre,
    partenaire: rdv.partenaire,
    technicien: tech?.nom?.trim() || null,
    demarre_at: rdv.demarre_at,
    termine_at: fin.toISOString(),
    duree_min: minutesTravaillees(rdv, fin.getTime()),
    type_intervention: rdv.nature_dossier || rdv.type,
    maintenance_label: TYPES_MAINTENANCE.find((t) => t.id === rdv.maintenance_type)?.label ?? null,
    puissance_borne: rdv.puissance_borne,
    phase_installation: rdv.phase_installation,
    type_pose: rdv.type_pose,
    metrage_inclus_m: inclus,
    metrage_reel_m: reel,
    supplement_m: reel == null ? null : Math.max(0, reel - inclus),
    observations: rdv.retour_observations,
    delestage: rdv.retour_delestage,
    repartiteur: rdv.retour_repartiteur,
    articles: normaliserArticlesRetour(rdv.retour_articles).map((a) => ({ libelle: a.libelle, quantite: a.quantite, unite: a.unite ?? null })),
    zip_url: (photosRows ?? []).length ? lienDossierPhotos(rdv.public_token) : null,
    pv_url: await lienPvSigne(supabase, id),
  };
  // Renvoi : le lien de téléchargement repart pour 30 jours et attend un nouvel accusé.
  if (opts.renvoi) await supabase.from("rendezvous").update({ lien_dossier_renvoye_at: new Date().toISOString() }).eq("id", id);
  // Renvoi explicite : clé unique pour que l'email reparte réellement.
  const suffixe = opts.renvoi ? `-${Date.now()}` : "";
  const envoyes: string[] = [];
  for (const destinataire of destinataires) {
    const res = await sendTemplateEmail("chantier-termine", destinataire, {
      // La copie de l'entreprise porte « interne » : l'ouvrir ne vaut pas accusé de téléchargement du client.
      templateData: destinataire.toLowerCase() === COMPANY.email.toLowerCase() && templateData.zip_url ? { ...templateData, zip_url: `${templateData.zip_url}?interne=1` } : templateData,
      idempotencyKey: `chantier-termine${opts.renvoi ? "-renvoi" : ""}-${id}-${destinataire.toLowerCase()}${suffixe}`,
    });
    if (res.sent) envoyes.push(destinataire);
  }
  return envoyes;
}
