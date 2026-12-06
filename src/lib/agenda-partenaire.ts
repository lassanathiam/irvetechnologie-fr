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