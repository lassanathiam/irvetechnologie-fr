import { rendezVousPasseNonFait } from './echec-chantier';

export const VUES_PILOTAGE = [
  { id: 'tous', label: 'Tous les chantiers' },
  { id: 'a_planifier', label: 'À planifier' },
  { id: 'affectes', label: 'Affectés' },
  { id: 'a_affecter', label: 'À affecter' },
  { id: 'programmes', label: 'Programmés' },
  { id: 'en_cours', label: 'Travaux en cours' },
  { id: 'problemes', label: 'Problèmes / pauses' },
  { id: 'partiels', label: 'En pause / partiellement réalisés' },
  { id: 'termines', label: 'Travaux terminés' },
  { id: 'clotures', label: 'Clôturés / archives' },
] as const;

type ChantierPilotage = {
  statut: string;
  date_debut?: string | null;
  archive?: boolean | null;
  date_a_confirmer?: boolean | null;
  technicien?: string | null;
  mission_technicien_id?: string | null;
  termine_at?: string | null;
  probleme?: boolean | null;
  demarre_at?: string | null;
  statut_facturation?: string | null;
  retour_complete_at?: string | null;
  chantier_valide?: boolean | null;
};

/** Existing archive presentation, without writing billing or work status. */
export function estCloturePlanning(r: ChantierPilotage): boolean {
  return Boolean(r.archive) || ['facture', 'paye'].includes(r.statut_facturation ?? '') ||
    ((Boolean(r.termine_at) || ['termine', 'realise'].includes(r.statut)) && Boolean(r.retour_complete_at) && Boolean(r.chantier_valide));
}

export function estAffectePlanning(r: ChantierPilotage): boolean {
  return Boolean(r.mission_technicien_id || r.technicien?.trim());
}

export const CATEGORIES_PLANNING = [
  { id: 'problemes', label: 'Problématiques' },
  { id: 'a_replanifier', label: 'À replanifier' },
  { id: 'partiels', label: 'En pause' },
  { id: 'en_cours', label: 'En cours' },
  { id: 'a_planifier', label: 'Date à fixer' },
  { id: 'a_affecter', label: 'Sans intervenant' },
  { id: 'programmes', label: 'Programmés' },
  { id: 'termines', label: 'Terminés à valider' },
  { id: 'clotures', label: 'Clôturés' },
  { id: 'annules', label: 'Annulés' },
] as const;

/** One exclusive category per dossier; alerts never reopen closed records. */
/** Past appointments never done are shown « À replanifier » without any write. */
export function categoriePlanning(r: ChantierPilotage, maintenant: number = Date.now()): typeof CATEGORIES_PLANNING[number]['id'] {
  if (r.statut === 'annule') return 'annules';
  if (estCloturePlanning(r)) return 'clotures';
  if (r.probleme) return 'problemes';
  if (r.termine_at || ['termine', 'realise'].includes(r.statut)) return 'termines';
  if (r.statut === 'non_realise' || rendezVousPasseNonFait(r, maintenant)) return 'a_replanifier';
  if (r.statut === 'en_pause' || (r.demarre_at && r.statut !== 'en_cours')) return 'partiels';
  if (r.statut === 'en_cours') return 'en_cours';
  if (r.date_a_confirmer) return 'a_planifier';
  return estAffectePlanning(r) ? 'programmes' : 'a_affecter';
}

/** Finished, closed and cancelled jobs join the map only when their own tab is chosen. */
export function visibleCartePlanning(r: ChantierPilotage, vue?: string | null): boolean {
  if (vue && ['termines', 'clotures', 'annules'].includes(vue) && categoriePlanning(r) === vue) return true;
  return !estCloturePlanning(r) && !r.termine_at && ['planifie', 'confirme', 'en_cours', 'en_pause', 'non_realise'].includes(r.statut);
}

export function correspondAffectationPlanning(r: ChantierPilotage, filtre: string): boolean {
  return filtre === 'affectes' ? estAffectePlanning(r) : filtre === 'non_affectes' ? !estAffectePlanning(r) : true;
}

/** Read-only operational views: billing never determines completion. */
export function correspondPilotage(r: ChantierPilotage, vue: string): boolean {
  if (vue === 'tous') return true;
  if (r.statut === 'annule') return false;
  if (vue === 'clotures') return estCloturePlanning(r);
  if (vue === 'partiels' || vue === 'programmes' || vue === 'a_affecter' || vue === 'a_replanifier') return categoriePlanning(r) === vue;
  const termine = Boolean(r.termine_at) || ['termine', 'realise'].includes(r.statut);
  if (vue === 'termines') return termine;
  if (vue === 'problemes') return Boolean(r.probleme) || (!termine && r.statut === 'en_pause');
  if (termine || r.archive) return false;
  if (vue === 'a_planifier') return Boolean(r.date_a_confirmer);
  if (vue === 'affectes') return Boolean(r.mission_technicien_id || r.technicien?.trim());
  if (vue === 'en_cours') return r.statut === 'en_cours';
  return true;
}
/** Month view of the Planning: the appointment date falls in the reference month (local time). */
export function dansMoisPlanning(dateDebut: string | null | undefined, reference: Date): boolean {
  if (!dateDebut) return false;
  const d = new Date(dateDebut);
  return d.getFullYear() === reference.getFullYear() && d.getMonth() === reference.getMonth();
}

/** Local month key (YYYY-MM) of an appointment date, or null when the date is missing. */
export function cleMoisPlanning(dateDebut: string | null | undefined): string | null {
  if (!dateDebut) return null;
  const d = new Date(dateDebut);
  return Number.isNaN(d.getTime()) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Date-range view of the Planning: both bounds (YYYY-MM-DD, local days) are included; a missing bound is open. */
export function dansDatesPlanning(dateDebut: string | null | undefined, du?: string | null, au?: string | null): boolean {
  const mois = cleMoisPlanning(dateDebut);
  if (!mois) return false;
  const jour = `${mois}-${String(new Date(dateDebut!).getDate()).padStart(2, '0')}`;
  return (!du || jour >= du) && (!au || jour <= au);
}

/** Monday-based week label key (YYYY-MM-DD of the Monday, local time). */
export function lundiPlanning(dateDebut: string): string {
  const d = new Date(dateDebut);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
