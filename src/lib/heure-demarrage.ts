/** Vérifie une heure d'arrivée saisie après un oubli du bouton de démarrage. */
export function heureDemarrageSaisie(
  valeur: string,
  maintenant = Date.now(),
  termineAt?: string | null,
): string {
  const horodatage = Date.parse(valeur);
  if (!Number.isFinite(horodatage)) {
    throw new Error("Saisissez une date et une heure d’arrivée valides.");
  }
  if (horodatage > maintenant) {
    throw new Error("L’heure d’arrivée ne peut pas être dans le futur.");
  }
  if (termineAt && horodatage > Date.parse(termineAt)) {
    throw new Error("L’heure d’arrivée ne peut pas être après la fin des travaux.");
  }
  return new Date(horodatage).toISOString();
}
