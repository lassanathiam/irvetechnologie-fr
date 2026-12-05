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

export function identiteAffectationMission(tech: {id: string; nom: string} | null) {
  return { mission_technicien_id: tech?.id ?? null, technicien: tech?.nom ?? null };
}

export function missionsCartographiables<T extends { lat: number | string | null; lng: number | string | null }>(missions: T[]) {
  return missions.filter(m => m.lat != null && m.lng != null && Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)));
}

export function joursMissionTerrain(missions: { date_debut: string; statut: string; termine_at: string | null }[], maintenant = Date.now()) {
  const jourParis = (date: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const [annee, mois, jour] = jourParis(maintenant).split('-').map(Number);
  const depart = Date.UTC(annee ?? 0, (mois ?? 1) - 1, jour ?? 1, 12);
  const datesTravaillees = new Set(missions.filter(m => !m.termine_at && !['termine', 'realise', 'annule'].includes(m.statut)).map(m => new Date(m.date_debut).getTime()).filter(Number.isFinite).map(jourParis));
  const jours: string[] = [];
  for (let offset = 0; jours.length < 2; offset++) {
    const timestamp = depart + offset * 86_400_000;
    const date = jourParis(timestamp);
    const semaine = new Date(timestamp).getUTCDay();
    if ((semaine !== 0 && semaine !== 6) || datesTravaillees.has(date)) jours.push(date);
  }
  return jours;
}

export function classerMissionsTerrain<T extends { date_debut: string; statut: string; termine_at: string | null; probleme?: boolean | null }>(missions: T[], maintenant = Date.now()) {
  const jourParis = (date: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const jours = joursMissionTerrain(missions, maintenant);
  const dernierJour = jours[1] ?? jours[0] ?? '';
  const groupes = { proches: [] as T[], a_venir: [] as T[], retard: [] as T[], pause_probleme: [] as T[], termines: [] as T[] };
  for (const mission of missions) {
    if (mission.statut === 'annule') continue;
    if (mission.termine_at || ['termine', 'realise'].includes(mission.statut)) { groupes.termines.push(mission); continue; }
    const timestamp = new Date(mission.date_debut).getTime();
    const date = Number.isFinite(timestamp) ? jourParis(timestamp) : '';
    if (jours.includes(date)) groupes.proches.push(mission);
    else if (mission.statut === 'en_pause' || mission.probleme) groupes.pause_probleme.push(mission);
    else if (date && date > dernierJour) groupes.a_venir.push(mission);
    else groupes.retard.push(mission);
  }
  for (const groupe of Object.values(groupes)) groupe.sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
  return groupes;
}
