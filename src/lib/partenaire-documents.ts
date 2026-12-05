import { nomDonneur } from './etape-chantier';
/** Un document n'est visible qu'après envoi, pour le bon client et la bonne équipe. */
export function documentPartenaireAutorise(a:{client_nom:string;created_by:string|null;sent_at:string|null;statut:string},identites:Set<string>,auteur:string|null) {
 return Boolean(auteur && a.created_by===auteur && a.sent_at && a.statut!=='annule' && identites.has(nomDonneur(a.client_nom)));
}
