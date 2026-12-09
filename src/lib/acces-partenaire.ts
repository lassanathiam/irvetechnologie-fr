/**
 * Règle d'accès à l'espace partenaire, utilisable côté navigateur et serveur.
 * Le lien privé reste toujours obligatoire ; le code à 6 chiffres ne l'est plus
 * quand l'équipe a activé « Accès sans code » sur la fiche du partenaire.
 */
export type AccesPartenaire = { pin_hash: string | null; acces_sans_code: boolean | null };

/** Le lien seul suffit-il à ouvrir l'espace ? */
export function accesSansCode(p: AccesPartenaire): boolean {
  return p.acces_sans_code === true;
}

/** L'espace peut-il être ouvert (code créé, ou accès sans code activé) ? */
export function accesOuvert(p: AccesPartenaire): boolean {
  return accesSansCode(p) || Boolean(p.pin_hash);
}
