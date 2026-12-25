/** Les rappels internes ne passent jamais par cette règle documentaire. */
export function concerneEnsio(email: string, identite?: string | null): boolean {
  return /@ensio\.eu$/i.test(email.trim()) || /\bensio\b/i.test(identite ?? "");
}

/** ICR est reconnu par sa société ou par l'adresse de son contact, jamais par un autre client. */
export function concerneIcr(email: string, identite?: string | null): boolean {
  return /@icrenergysystem\.fr$/i.test(email.trim()) || /\bicr\b/i.test(identite ?? "");
}

export function copieDistincte(principal: string, copie?: string | null): string | null {
  const adresse = copie?.trim();
  return adresse && adresse.toLowerCase() !== principal.trim().toLowerCase() ? adresse : null;
}