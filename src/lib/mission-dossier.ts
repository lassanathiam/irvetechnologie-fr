import { z } from 'zod';
import { NATURES_INTERVENTION } from './chantier-intervention';

// Only operational fields: no assignment, invoice, payment or signature updates.
export const saisieDossierMission = z.object({
  nature_dossier: z.enum(NATURES_INTERVENTION).nullable().optional(),
  checklist_materiel: z.record(z.boolean()).optional(),
  metrage_reel_m: z.number().min(0).max(10000).nullable().optional(),
  retour_observations: z.string().trim().max(4000).optional(),
  retour_delestage: z.boolean().optional(),
  retour_repartiteur: z.boolean().optional(),
  probleme: z.boolean().optional(),
  probleme_note: z.string().trim().max(4000).nullable().optional(),
  maintenance_type: z.enum(['probleme_installation','mise_en_service','remise_en_etat','remplacement_borne']).nullable().optional(),
  retour_articles: z.array(z.object({
    code: z.string().trim().min(1).max(80), libelle: z.string().trim().min(1).max(300),
    quantite: z.number().positive().max(10000), prix_unitaire: z.number().min(0).max(100000),
    unite: z.string().trim().max(40).optional(), tes: z.boolean().optional(),
  })).max(40).optional(),
});

export type SaisieDossierMission = z.infer<typeof saisieDossierMission>;