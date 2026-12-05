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