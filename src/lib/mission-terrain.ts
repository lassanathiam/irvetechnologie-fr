import { rendezVousPasseNonFait } from './echec-chantier';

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

const cleNomTechnicien = (nom: string | null | undefined) => (nom ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
/** Deux écritures du même technicien (« ALTAJ » et « Altaj Mohamed ») désignent la même personne. */
export function memeTechnicien(a: string | null | undefined, b: string | null | undefined) {
  const x = cleNomTechnicien(a), y = cleNomTechnicien(b);
  return Boolean(x) && Boolean(y) && (x === y || x.split(' ')[0] === y.split(' ')[0]);
}
/** Retrouve le technicien du portail visé par un nom du Planning ; en cas de doute (homonymes), personne. */
export function technicienPortailPourNom<T extends { id: string; nom: string }>(nom: string | null | undefined, techs: T[]): T | null {
  const cle = cleNomTechnicien(nom);
  if (!cle) return null;
  const exact = techs.filter(t => cleNomTechnicien(t.nom) === cle);
  if (exact.length === 1) return exact[0]!;
  const proches = techs.filter(t => memeTechnicien(t.nom, nom));
  return proches.length === 1 ? proches[0]! : null;
}
export function identiteAffectationMission(tech: {id: string; nom: string} | null) {
  return { mission_technicien_id: tech?.id ?? null, technicien: tech?.nom ?? null };
}

export function missionsCartographiables<T extends { lat: number | string | null; lng: number | string | null }>(missions: T[]) {
  return missions.filter(m => m.lat != null && m.lng != null && Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng)));
}

export function joursMissionTerrain(missions: { date_debut: string; statut: string; termine_at: string | null }[], maintenant = Date.now()) {
  return semaineMissionTerrain(missions, lundiMissionTerrain(maintenant)).map(j => j.jour);
}

export function jourMissionTerrain(date: string | number) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(date));
}
export function decalerJourMission(jour: string, jours: number) {
  const date = new Date(`${jour}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + jours);
  return date.toISOString().slice(0, 10);
}
/** Le week-end, préparer la semaine qui arrive ; dates toujours en heure de Paris. */
export function lundiMissionTerrain(maintenant = Date.now()) {
  const jour = jourMissionTerrain(maintenant);
  const n = new Date(`${jour}T12:00:00Z`).getUTCDay();
  return decalerJourMission(jour, n === 0 ? 1 : n === 6 ? 2 : 1 - n);
}
export function semaineMissionTerrain<T extends { date_debut: string; statut: string }>(missions: T[], lundi: string) {
  const jours = Array.from({ length: 7 }, (_, i) => {
    const jour = decalerJourMission(lundi, i);
    return { jour, items: missions.filter(m => m.statut !== 'annule' && jourMissionTerrain(m.date_debut) === jour).sort((a,b) => a.date_debut.localeCompare(b.date_debut)) };
  });
  return jours.filter((j,i) => i < 5 || j.items.length > 0);
}
export function rechercherMission<T extends { client_nom: string; adresse: string; cp_ville?: string | null; reseau_client?: string | null; titre?: string | null; technicien?: string | null }>(missions: T[], saisie: string) {
  const normaliser = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const mots = normaliser(saisie).split(/\s+/).filter(Boolean);
  return missions.filter(m => mots.every(mot => normaliser([m.client_nom,m.adresse,m.cp_ville,m.reseau_client,m.titre,m.technicien].filter(Boolean).join(' ')).includes(mot)));
}

export function classerMissionsTerrain<T extends { date_debut: string; statut: string; termine_at: string | null; probleme?: boolean | null }>(missions: T[], maintenant = Date.now()) {
  const jourParis = (date: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const jours = joursMissionTerrain(missions, maintenant);
  const dernierJour = jours.at(-1) ?? '';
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

/** Onglets du portail : un chantier n'apparaît que dans un seul onglet, avec la même règle de date que le Planning. */
export const ONGLETS_MISSION = ['a_faire', 'en_cours', 'probleme', 'a_replanifier', 'termine'] as const;
export type OngletMission = typeof ONGLETS_MISSION[number];
type MissionOnglet = {
  date_debut?: string | null;
  statut: string;
  demarre_at?: string | null;
  termine_at: string | null;
  probleme?: boolean | null;
  date_a_confirmer?: boolean | null;
  archive?: boolean | null;
};
export function ongletMission(m: MissionOnglet, maintenant: number = Date.now()): OngletMission | null {
  if (m.statut === 'annule') return null;
  if (m.termine_at || ['termine', 'realise'].includes(m.statut)) return 'termine';
  if (m.statut === 'non_realise' || rendezVousPasseNonFait(m, maintenant)) return 'a_replanifier';
  if (m.probleme || m.statut === 'en_pause') return 'probleme';
  if (m.statut === 'en_cours') return 'en_cours';
  return 'a_faire';
}
export function compterOngletsMission(missions: MissionOnglet[], maintenant: number = Date.now()) {
  const total: Record<OngletMission, number> = { a_faire: 0, en_cours: 0, termine: 0, probleme: 0, a_replanifier: 0 };
  for (const m of missions) { const o = ongletMission(m, maintenant); if (o) total[o] += 1; }
  return total;
}

/** Prochaine intervention réellement à faire, toutes semaines confondues. */
export function prochaineMission<T extends MissionOnglet & { date_debut: string }>(missions: T[], maintenant: number = Date.now()) {
  return missions
    .filter(m => ongletMission(m, maintenant) === 'a_faire')
    .sort((a, b) => a.date_debut.localeCompare(b.date_debut))[0] ?? null;
}

/** Chantier ouvert d'office à l'arrivée dans le portail : celui déjà en cours, sinon le premier à faire aujourd'hui, sinon le prochain à faire. */
export function missionDuJour<T extends { date_debut: string; statut: string; termine_at: string | null; probleme?: boolean | null }>(missions: T[], maintenant: number = Date.now()) {
  const parDate = [...missions].sort((a, b) => a.date_debut.localeCompare(b.date_debut));
  const aujourdHui = jourMissionTerrain(maintenant);
  return parDate.find(m => ongletMission(m, maintenant) === 'en_cours')
    ?? parDate.find(m => ongletMission(m, maintenant) === 'a_faire' && jourMissionTerrain(m.date_debut) === aujourdHui)
    ?? prochaineMission(parDate.filter(m => jourMissionTerrain(m.date_debut) >= aujourdHui), maintenant)
    ?? prochaineMission(parDate, maintenant);
}
