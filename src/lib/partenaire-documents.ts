import { nomDonneur } from './etape-chantier';
/** Un document n'est visible qu'après envoi, pour le bon client et la bonne équipe. */
export function documentPartenaireAutorise(a:{client_nom:string;created_by:string|null;sent_at:string|null;statut:string},identites:Set<string>,auteur:string|null) {
 return Boolean(auteur && a.created_by===auteur && a.sent_at && a.statut!=='annule' && identites.has(nomDonneur(a.client_nom)));
}

/**
 * Vente directe (devis accepté puis facture, sans attachement) : la facture n'est montrée au partenaire
 * que si elle lui est adressée, émise par son équipe, ni brouillon ni annulée.
 */
export function factureDirectePartenaireAutorisee(f:{client_nom:string;created_by:string|null;statut:string;attachement_id?:string|null},identites:Set<string>,auteur:string|null) {
 return Boolean(auteur && f.created_by===auteur && !f.attachement_id && !['brouillon','annulee'].includes(f.statut) && identites.has(nomDonneur(f.client_nom)));
}
