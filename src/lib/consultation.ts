/**
 * Une ouverture de devis, de facture ou d'attachement ne compte comme « consulté »
 * que si elle vient du client : jamais d'un membre de l'équipe connecté, ni d'un
 * lien marqué « interne ».
 */
export function consultationComptee(v: { equipe: boolean; interne?: boolean | null }): boolean {
  return !v.equipe && !v.interne;
}
