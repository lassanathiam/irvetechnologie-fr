import { cleCommande } from "./attachement-suivi";
import { nomDonneur } from "./etape-chantier";

export type AttachementARegrouper = { id: string; numero: string; client_nom: string; total_ht: number; bon_commande?: string | null; facture_id?: string | null; statut?: string | null; attachement_initial_id?: string | null; autoliquidation?: boolean; depose_at?: string | null; envoye_facturation_at?: string | null; paye_at?: string | null; objet?: string | null; chantiers?: { client_nom?: string | null }[] };

export function erreurRegroupement(attachements: AttachementARegrouper[], commande: string, montant: number): string | null {
  const base = attachements[0];
  if (!base || attachements.length < 2) return "Cochez au moins deux attachements à regrouper.";
  if (attachements.some((a) => a.facture_id || ["annule", "facture", "paye"].includes(a.statut ?? "") || a.paye_at || a.depose_at || a.envoye_facturation_at)) return "Sélectionnez uniquement des attachements non facturés et non déposés.";
  if (attachements.some((a) => nomDonneur(a.client_nom) !== nomDonneur(base.client_nom) || a.autoliquidation !== base.autoliquidation)) return "Sélectionnez un seul donneur d’ordre, avec la même TVA.";
  if (!attachements.some((a) => !a.attachement_initial_id)) return "Incluez un attachement principal, pas seulement des TS.";
  const cle = cleCommande(commande);
  if (!cle) return "Renseignez le numéro de commande reçu.";
  if (attachements.some((a) => cleCommande(a.bon_commande) && cleCommande(a.bon_commande) !== cle)) return "Un attachement appartient déjà à une autre commande.";
  const total = attachements.reduce((s, a) => s + Number(a.total_ht), 0);
  if (!Number.isFinite(montant) || Math.round(montant * 100) !== Math.round(total * 100)) return "Le montant de la commande doit correspondre au total sélectionné. Aucun prix ne sera modifié automatiquement.";
  return null;
}