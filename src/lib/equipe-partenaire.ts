/**
 * Équipe propre d'un partenaire (navigateur et serveur) : ses techniciens invités et ses chantiers internes.
 * Un partenaire n'affecte que ses techniciens, et seulement sur ses chantiers internes encore ouverts ;
 * les chantiers confiés à l'entreprise restent affectés par le bureau.
 */
type ChantierEquipe = { interne_partenaire?: boolean | null; partenaire_id?: string | null; statut?: string | null; termine_at?: string | null; archive?: boolean | null };

/** Chantier réalisé par l'équipe du partenaire : hors facturation, chiffres, rappels et emails de l'entreprise. */
export function chantierInterne(r: { interne_partenaire?: boolean | null }): boolean {
  return r.interne_partenaire === true;
}

export function technicienDuPartenaire(t: { partenaire_id?: string | null }, partenaireId: string): boolean {
  return Boolean(partenaireId) && t.partenaire_id === partenaireId;
}

export function affectationPartenairePossible(r: ChantierEquipe, partenaireId: string): boolean {
  return chantierInterne(r) && Boolean(partenaireId) && r.partenaire_id === partenaireId && !r.archive && !r.termine_at && !["termine", "realise", "annule"].includes(r.statut ?? "");
}

/** Message prêt à coller dans WhatsApp pour inviter un technicien. */
export function messageInvitation(nom: string, entreprise: string, lien: string): string {
  const prenom = nom.trim().split(/\s+/)[0] ?? "";
  return `Bonjour ${prenom}, voici votre accès aux chantiers ${entreprise}. Ouvrez ce lien sur votre téléphone, choisissez un code à 6 chiffres, puis installez l'application : ${lien}`;
}
