import { isDossierTermine, type DossierPartenaireBucketInput } from './partenaireDossierBuckets';
import type { Json } from '@/integrations/supabase/types';

export function dossierPartenaireTelechargeable(d: DossierPartenaireBucketInput & { probleme?: boolean | null }): boolean {
  return d.statut !== 'annule' && (isDossierTermine(d) || Boolean(d.demarre_at) || Boolean(d.probleme) || ['en_cours', 'en_pause', 'non_realise'].includes(d.statut ?? ''));
}

export type DetailsTravaux = {
  client_nom: string; adresse: string; cp_ville?: string | null; statut?: string | null;
  reseau_client?: string | null; technicien?: string | null; nature_dossier?: string | null;
  metrage_m?: number | null; metrage_reel_m?: number | null; retour_articles?: Json;
  retour_observations?: string | null; probleme_note?: string | null; echec_motif?: string | null;
  demarre_at?: string | null; termine_at?: string | null;
};
export function lignesDetailsTravaux(d: DetailsTravaux): string[] {
  const lignes = ['Qualifications IRVE P1 / P2 / P3', `Chantier : ${d.client_nom}`, `Adresse : ${d.adresse} ${d.cp_ville ?? ''}`, `Opérateur : ${d.reseau_client || 'Non renseigné'}`, `Responsable : ${d.technicien || 'À affecter'}`, `État enregistré : ${d.statut ?? 'Non renseigné'}`, `Intervention : ${d.nature_dossier || 'Non renseignée'}`];
  const date = (v: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(new Date(v));
  if (d.demarre_at) lignes.push(`Démarrage : ${date(d.demarre_at)}`);
  lignes.push(d.termine_at ? `Fin : ${date(d.termine_at)}` : 'Travaux non clôturés : pièces provisoires, PV non nécessairement signé.');
  lignes.push(`Câble réellement tiré : ${d.metrage_reel_m == null ? 'Non renseigné' : `${d.metrage_reel_m} m`}`);
  if (d.metrage_m != null) lignes.push(`Métrage prévu (distinct du réalisé) : ${d.metrage_m} m`);
  lignes.push('', 'Travaux et quantités saisis sur le terrain :');
  const articles = Array.isArray(d.retour_articles) ? d.retour_articles : [];
  for (const a of articles) {
    if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a['libelle'] !== 'string' || typeof a['quantite'] !== 'number') continue;
    lignes.push(`• ${a['libelle']} : ${a['quantite']}${typeof a['unite'] === 'string' ? ` ${a['unite']}` : ''}${a['tes'] === true ? ' (travaux supplémentaires)' : ''}`);
  }
  if (!articles.length) lignes.push('Aucune quantité enregistrée (percements, cheminement, etc.).');
  lignes.push('', `Observations terrain : ${d.retour_observations || 'Non renseignées'}`);
  if (d.probleme_note) lignes.push(`Problème signalé : ${d.probleme_note}`);
  if (d.echec_motif) lignes.push(`Motif de non-réalisation : ${d.echec_motif}`);
  lignes.push('', 'Les données absentes ne sont pas estimées. Cet export ne valide, ne facture et ne clôture aucun chantier.');
  return lignes;
}