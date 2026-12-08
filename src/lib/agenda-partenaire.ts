import { isDossierTermine } from './partenaireDossierBuckets';
import { cleNomEquipe, construireCarteNomsEquipe, nomEquipeUnifie } from './centre-controle';

export type InterventionAgenda = {
  date_debut: string; date_a_confirmer?: boolean | null; demarre_at?: string | null;
  termine_at?: string | null; statut?: string | null; probleme?: boolean | null;
  technicien?: string | null;
};
export function jourParis(date: string): string {
  const d = new Date(date);
  if (!Number.isFinite(d.getTime())) return '';
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
}
export function etatIntervention(d: InterventionAgenda): 'termine'|'probleme'|'partiel'|'encours'|'planifie' {
  if (isDossierTermine(d)) return 'termine';
  if (d.probleme || d.statut === 'en_pause' || d.statut === 'non_realise') return 'probleme';
  if (d.demarre_at && d.statut !== 'en_cours') return 'partiel';
  if (d.demarre_at || d.statut === 'en_cours') return 'encours';
  return 'planifie';
}
export function listerTechniciensAgenda<T extends Pick<InterventionAgenda, 'technicien'>>(dossiers: T[]): string[] {
  const carte = construireCarteNomsEquipe(dossiers.map((d) => d.technicien));
  const uniques = new Map<string, string>();
  for (const d of dossiers) {
    const nom = nomEquipeUnifie(d.technicien, carte, 'Non affecté');
    const cle = cleNomEquipe(nom);
    if (!uniques.has(cle)) uniques.set(cle, nom);
  }
  return [...uniques.values()].sort((a, b) => a.localeCompare(b, 'fr'));
}

export function filtrerAgenda<T extends InterventionAgenda>(dossiers:T[], filtre:{periode:string;date:string;technicien:string;etat:string}):T[] {
  const ancre = /^\d{4}-\d{2}-\d{2}$/.test(filtre.date) ? filtre.date : jourParis(new Date().toISOString());
  const lundi = new Date(`${ancre}T12:00:00Z`);
  lundi.setUTCDate(lundi.getUTCDate() - (lundi.getUTCDay()+6)%7);
  const debut = lundi.toISOString().slice(0,10);
  const dimanche = new Date(lundi); dimanche.setUTCDate(dimanche.getUTCDate()+6);
  const fin = dimanche.toISOString().slice(0,10);
  const carte = construireCarteNomsEquipe(dossiers.map((d) => d.technicien));
  const cibleTech = filtre.technicien ? cleNomEquipe(nomEquipeUnifie(filtre.technicien, carte, 'Non affecté')) : '';
  return dossiers.filter(d => {
    if (d.statut === 'annule') return false;
    if (cibleTech && cleNomEquipe(nomEquipeUnifie(d.technicien, carte, 'Non affecté')) !== cibleTech) return false;
    const etat = etatIntervention(d);
    if (filtre.etat === 'demarres' && !d.demarre_at) return false;
    if (['termine','probleme','partiel','planifie','encours'].includes(filtre.etat) && etat !== filtre.etat) return false;
    if (filtre.periode === 'tous') return true;
    if (d.date_a_confirmer && !d.demarre_at) return false;
    const jour = jourParis(filtre.etat === 'demarres' ? d.demarre_at ?? d.date_debut : d.date_debut);
    return filtre.periode === 'mois' ? jour.slice(0,7) === ancre.slice(0,7) : jour >= debut && jour <= fin;
  }).sort((a,b) => (filtre.etat === 'demarres' ? a.demarre_at ?? a.date_debut : a.date_debut).localeCompare(filtre.etat === 'demarres' ? b.demarre_at ?? b.date_debut : b.date_debut));
}
/** Jour d'agenda d'un chantier : démarrage réel s'il existe, sinon rendez-vous prévu ; rien pour une date à confirmer. */
export function jourAgenda(d: InterventionAgenda): string {
  if (d.statut === 'annule' || (d.date_a_confirmer && !d.demarre_at)) return '';
  return jourParis(d.demarre_at ?? d.date_debut);
}

/** Chantiers regroupés par jour (heure croissante), pour le calendrier ; même filtre technicien que la liste. */
export function rdvParJour<T extends InterventionAgenda>(dossiers: T[], technicien = ''): Map<string, T[]> {
  const carte = construireCarteNomsEquipe(dossiers.map((d) => d.technicien));
  const cible = technicien ? cleNomEquipe(nomEquipeUnifie(technicien, carte, 'Non affecté')) : '';
  const jours = new Map<string, T[]>();
  for (const d of dossiers) {
    const jour = jourAgenda(d);
    if (!jour) continue;
    if (cible && cleNomEquipe(nomEquipeUnifie(d.technicien, carte, 'Non affecté')) !== cible) continue;
    jours.set(jour, [...(jours.get(jour) ?? []), d]);
  }
  for (const liste of jours.values()) liste.sort((a, b) => (a.demarre_at ?? a.date_debut).localeCompare(b.demarre_at ?? b.date_debut));
  return jours;
}

/** Semaines complètes (lundi → dimanche) couvrant le mois de la date donnée. */
export function grilleMois(ancre: string): { jour: string; dansMois: boolean }[][] {
  const base = /^\d{4}-\d{2}/.test(ancre) ? ancre.slice(0, 7) : jourParis(new Date().toISOString()).slice(0, 7);
  const d = new Date(`${base}-01T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  const semaines: { jour: string; dansMois: boolean }[][] = [];
  do {
    const semaine: { jour: string; dansMois: boolean }[] = [];
    for (let i = 0; i < 7; i++) { const jour = d.toISOString().slice(0, 10); semaine.push({ jour, dansMois: jour.slice(0, 7) === base }); d.setUTCDate(d.getUTCDate() + 1); }
    semaines.push(semaine);
  } while (d.toISOString().slice(0, 7) === base);
  return semaines;
}

export function moisVoisin(ancre: string, decalage: number): string {
  const d = new Date(`${ancre.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + decalage);
  return d.toISOString().slice(0, 10);
}
