export const VUES_PILOTAGE = [
  { id: 'tous', label: 'Tous les chantiers' },
  { id: 'a_planifier', label: 'À planifier' },
  { id: 'affectes', label: 'Affectés' },
  { id: 'en_cours', label: 'Travaux en cours' },
  { id: 'problemes', label: 'Problèmes / pauses' },
  { id: 'termines', label: 'Travaux terminés' },
] as const;

type ChantierPilotage = {
  statut: string;
  archive?: boolean | null;
  date_a_confirmer?: boolean | null;
  technicien?: string | null;
  mission_technicien_id?: string | null;
  termine_at?: string | null;
  probleme?: boolean | null;
};

/** Read-only operational views: billing never determines completion. */
export function correspondPilotage(r: ChantierPilotage, vue: string): boolean {
  if (vue === 'tous') return true;
  if (r.statut === 'annule') return false;
  const termine = Boolean(r.termine_at) || ['termine', 'realise'].includes(r.statut);
  if (vue === 'termines') return termine;
  if (vue === 'problemes') return Boolean(r.probleme) || (!termine && r.statut === 'en_pause');
  if (termine || r.archive) return false;
  if (vue === 'a_planifier') return Boolean(r.date_a_confirmer);
  if (vue === 'affectes') return Boolean(r.mission_technicien_id || r.technicien?.trim());
  if (vue === 'en_cours') return r.statut === 'en_cours';
  return true;
}