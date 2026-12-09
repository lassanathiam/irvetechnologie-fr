import { etapeAttachement, etapeDepotFacture, peutDeposerFacture } from './suivi-facturation';
import { etatEnvoi } from './attachement-envoi';

export const COLONNES_ATTACHEMENTS_PARTENAIRE = [
  { cle: 'validation', titre: 'En attente de validation', detail: 'Consulter et valider les attachements reçus.' },
  { cle: 'facturation', titre: 'Validés / À facturer', detail: 'IRVE prépare la facture correspondante.' },
  { cle: 'depot', titre: 'Factures à déposer', detail: 'Facture créée, dépôt restant à enregistrer.' },
  { cle: 'paiement', titre: 'En attente de paiement', detail: 'Facture déposée, règlement non enregistré.' },
  { cle: 'cloture', titre: 'Payés / Clôturés', detail: 'Règlement enregistré, documents conservés.' },
  { cle: 'correction', titre: 'Corrections demandées', detail: 'Attachements à revoir avant validation.' },
] as const;

export type ColonneAttachementPartenaire = typeof COLONNES_ATTACHEMENTS_PARTENAIRE[number]['cle'];
export type SuiviAttachementPartenaire = {
  statut: string;
  accepted_at?: string | null;
  validation_requise?: boolean | null;
  demande_correction?: string | null;
  depose_at?: string | null;
  envoye_facturation_at?: string | null;
  paye_at?: string | null;
  facture?: { statut: string; depose_at?: string | null; paid_at?: string | null } | null;
};

/** Classement d'affichage uniquement : ne crée ni facture, ni dépôt, ni paiement. */
export function colonneAttachementPartenaire(a: SuiviAttachementPartenaire): ColonneAttachementPartenaire {
  const facture = a.facture;
  const envoi = etatEnvoi({ statut: facture && a.statut === 'facture' ? 'envoye' : a.statut, accepted_at: a.accepted_at ?? null });
  if (facture && peutDeposerFacture(facture)) {
    const etape = etapeDepotFacture(facture);
    return etape === 'payee' ? 'cloture' : etape === 'deposee' ? 'paiement' : 'depot';
  }
  // Les anciens suivis d'attachement restent lisibles en l'absence de facture liée.
  if (!facture) {
    const etape = etapeAttachement(a);
    if (etape === 'paye') return 'cloture';
    if (etape === 'depose' || etape === 'envoye_facturation') return 'paiement';
    if (envoi === 'facture') return 'depot';
  }
  if (envoi === 'valide') return 'facturation';
  if (envoi === 'refuse' || a.demande_correction?.trim()) return 'correction';
  if (a.validation_requise === false) return 'facturation';
  return 'validation';
}

type MontantAttachement = SuiviAttachementPartenaire & { date_emission: string; total_ht: number | string | null };

/** Mois (AAAA-MM) contenant au moins un attachement, du plus récent au plus ancien. */
export function moisAttachementsPartenaire(documents: { date_emission: string }[]): string[] {
  return [...new Set(documents.map(d => d.date_emission.slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m)))].sort().reverse();
}

/** Totaux HT d'affichage par étape, pour un mois d'émission ou toute la période (mois vide). */
export function totauxAttachementsPartenaire<T extends MontantAttachement>(documents: T[], mois = '') {
  const retenus = mois ? documents.filter(d => d.date_emission.slice(0, 7) === mois) : documents;
  const colonnes = COLONNES_ATTACHEMENTS_PARTENAIRE.map(c => {
    const docs = retenus.filter(d => colonneAttachementPartenaire(d) === c.cle);
    return { ...c, documents: docs, total_ht: Math.round(docs.reduce((s, d) => s + (Number(d.total_ht) || 0), 0) * 100) / 100 };
  });
  const somme = (cles: ColonneAttachementPartenaire[]) => Math.round(colonnes.filter(c => cles.includes(c.cle)).reduce((s, c) => s + c.total_ht, 0) * 100) / 100;
  return {
    colonnes,
    nombre: retenus.length,
    total_ht: somme(['validation', 'facturation', 'depot', 'paiement', 'cloture', 'correction']),
    paye_ht: somme(['cloture']),
    reste_ht: somme(['validation', 'facturation', 'depot', 'paiement', 'correction']),
  };
}
