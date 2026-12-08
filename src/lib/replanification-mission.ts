import { z } from 'zod';

export const motifReplanificationMission = z.string().trim().min(1, 'Précisez pourquoi le dossier est à replanifier.').max(1000);

/** Signaler seulement : conserver dates, preuves, temps accumulé et facturation. */
export function patchReplanificationMission(motif: string, maintenant: string) {
  const raison = motifReplanificationMission.parse(motif);
  return { statut: 'non_realise', probleme: true, probleme_note: `Dossier à replanifier — ${raison}`, echec_motif: raison, echec_at: maintenant };
}
