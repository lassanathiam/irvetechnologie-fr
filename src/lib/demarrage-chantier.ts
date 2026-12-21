export type DemarrageChantier = {
  statut: string;
  demarre_at: string | null;
  termine_at: string | null;
  temps_travail_secondes: number | null;
  probleme?: boolean | null;
};

// Une reprise après du travail réel ne doit jamais effacer les heures cumulées.
export function peutAnnulerDemarrage(r: DemarrageChantier): boolean {
  return r.statut === 'en_cours' && Boolean(r.demarre_at) && !r.termine_at
    && !r.probleme && (r.temps_travail_secondes ?? 0) === 0;
}

/** L'email « chantier démarré » ne part que pour les donneurs d'ordre qui l'ont demandé. */
export function emailDemarrageChantier(type: string, partenaireAbonne: boolean | null | undefined): boolean {
  return type === 'chantier_demarre' && partenaireAbonne === true;
}

export function emailActionChantier(type: string, message: string): boolean {
  // La clôture n'envoie que le retour de travaux détaillé, jamais une seconde alerte générale.
  if (['chantier_pause', 'chantier_non_realise', 'probleme'].includes(type)) return true;
  // Anciennes alertes encore en livraison : démarrages et clôtures restent silencieux.
  return type === 'avancement' && /— (Travaux en pause\.|Intervention non réalisée :)/.test(message);
}