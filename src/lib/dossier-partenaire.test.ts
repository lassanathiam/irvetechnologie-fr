import { expect, it } from 'bun:test';
import { dossierPartenaireTelechargeable, lignesDetailsTravaux } from './dossier-partenaire';

it('permet le téléchargement des dossiers terminés, partiels, en pause et problématiques', () => {
  for (const d of [{ statut: 'termine' }, { statut: 'en_cours' }, { statut: 'en_pause' }, { statut: 'confirme', demarre_at: '2026-12-05T08:00:00Z' }, { statut: 'confirme', probleme: true }]) expect(dossierPartenaireTelechargeable(d)).toBe(true);
  expect(dossierPartenaireTelechargeable({ statut: 'confirme' })).toBe(false);
  expect(dossierPartenaireTelechargeable({ statut: 'annule', probleme: true })).toBe(false);
});
it('exporte les mesures et quantités réellement saisies sans transformer le prévu en réel', () => {
  const texte = lignesDetailsTravaux({ client_nom: 'Essai', adresse: 'Nantes', metrage_m: 30, metrage_reel_m: 22, retour_articles: [{ libelle: 'Percement', quantite: 3, unite: 'u' }], retour_observations: 'Deuxième passage nécessaire.' }).join('\n');
  expect(texte).toContain('Câble réellement tiré : 22 m');
  expect(texte).toContain('Percement : 3 u');
  expect(texte).toContain('Métrage prévu (distinct du réalisé) : 30 m');
  const vide = lignesDetailsTravaux({ client_nom: 'Essai', adresse: 'Nantes', metrage_m: 30 }).join('\n');
  expect(vide).toContain('Câble réellement tiré : Non renseigné');
});