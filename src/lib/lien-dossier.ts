/** Lien de téléchargement du dossier photos d'un chantier : validité et accusé de téléchargement (navigateur et serveur). */
export const VALIDITE_LIEN_JOURS = 30;

export type ChantierLien = {
  statut?: string | null;
  date_debut?: string | null;
  termine_at?: string | null;
  archive_at?: string | null;
  echec_at?: string | null;
  lien_dossier_renvoye_at?: string | null;
  photos_zip_downloaded_at?: string | null;
};

const ms = (d?: string | null) => (d ? new Date(d).getTime() : 0);

/** Dernier envoi du lien : fin de chantier, archivage, non-réalisation ou renvoi explicite. Null tant que rien n'est parti. */
export function dernierEnvoiLien(r: ChantierLien): number | null {
  const reference = r.termine_at ?? r.archive_at ?? r.echec_at ?? (["termine", "realise"].includes(String(r.statut)) ? r.date_debut : null);
  if (!reference) return null;
  return Math.max(ms(reference), ms(r.termine_at), ms(r.archive_at), ms(r.echec_at), ms(r.lien_dossier_renvoye_at));
}

/** Le lien reste valable 30 jours après le dernier envoi : un renvoi redonne donc 30 jours. */
export function limiteLienDossier(r: ChantierLien): number | null {
  const envoi = dernierEnvoiLien(r);
  return envoi == null ? null : envoi + VALIDITE_LIEN_JOURS * 24 * 60 * 60 * 1000;
}

/** Le dossier a été téléchargé depuis le dernier renvoi (un téléchargement antérieur à un renvoi ne vaut pas accusé). */
export function telechargeDepuisEnvoi(r: ChantierLien): boolean {
  if (!r.photos_zip_downloaded_at) return false;
  return !r.lien_dossier_renvoye_at || ms(r.photos_zip_downloaded_at) >= ms(r.lien_dossier_renvoye_at);
}

export type EtatLien = "indisponible" | "telecharge" | "en_attente" | "expire";

export function etatLienDossier(r: ChantierLien, maintenant: number): { etat: EtatLien; limite: number | null } {
  const limite = limiteLienDossier(r);
  if (limite == null) return { etat: "indisponible", limite };
  if (telechargeDepuisEnvoi(r)) return { etat: "telecharge", limite };
  return { etat: maintenant > limite ? "expire" : "en_attente", limite };
}
