export const POSITION_RECENTE_MS = 120_000;
export const POSITION_EXPIRATION_MS = 600_000;
export function positionMissionVisible(memeTournee: boolean, actif: boolean, updatedAt: string, maintenant = Date.now()) {
  const age = maintenant - new Date(updatedAt).getTime();
  return memeTournee && actif && Number.isFinite(age) && age >= 0 && age <= POSITION_EXPIRATION_MS;
}
export function positionMissionAncienne(updatedAt: string, maintenant = Date.now()) {
  return maintenant - new Date(updatedAt).getTime() > POSITION_RECENTE_MS;
}
export function missionModifiable(statut: string, termineAt: string | null) {
  return !termineAt && !['termine', 'realise', 'annule'].includes(statut);
}
export function missionAffectee(affectation: string | null, technicienId: string, archive: boolean) {
  return affectation === technicienId && !archive;
}
