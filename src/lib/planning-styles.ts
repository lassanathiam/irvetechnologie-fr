export type StyleStatut = {
  label: string;
  badge: string;
  barre: string;
  bordureGauche: string;
  point: string;
  fond: string;
};

/** Code couleur unique partagé entre Planning, Techniciens et l'application Mission terrain. */
export const STATUT_STYLE: Record<string, StyleStatut> = {
  planifie: {
    label: "Planifié",
    badge: "bg-blue-600/15 text-blue-700 dark:text-blue-300 border-blue-600/50",
    barre: "before:bg-blue-600",
    bordureGauche: "border-l-blue-600",
    point: "bg-blue-600",
    fond: "bg-blue-50 dark:bg-blue-600/10 border-blue-300/70 dark:border-blue-600/30",
  },
  confirme: {
    label: "Confirmé",
    badge: "bg-sky-500/20 text-sky-700 dark:text-sky-300 border-sky-500/50",
    barre: "before:bg-sky-500",
    bordureGauche: "border-l-sky-500",
    point: "bg-sky-500",
    fond: "bg-sky-50 dark:bg-sky-500/10 border-sky-300/70 dark:border-sky-500/30",
  },
  en_cours: {
    label: "Travaux en cours",
    badge: "bg-violet-500/20 text-violet-700 dark:text-violet-300 border-violet-500/50",
    barre: "before:bg-violet-500",
    bordureGauche: "border-l-violet-500",
    point: "bg-violet-500",
    fond: "bg-violet-50 dark:bg-violet-500/10 border-violet-300/70 dark:border-violet-500/30",
  },
  en_pause: {
    label: "Partiellement réalisé",
    badge: "bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/50",
    barre: "before:bg-amber-500",
    bordureGauche: "border-l-amber-500",
    point: "bg-amber-500",
    fond: "bg-amber-50 dark:bg-amber-500/10 border-amber-300/70 dark:border-amber-500/30",
  },
  non_realise: {
    label: "À replanifier",
    badge: "bg-destructive/20 text-destructive border-destructive/50",
    barre: "before:bg-destructive",
    bordureGauche: "border-l-destructive",
    point: "bg-destructive",
    fond: "bg-destructive/10 border-destructive/30",
  },
  termine: {
    label: "Terminé",
    badge: "bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/50",
    barre: "before:bg-teal-500",
    bordureGauche: "border-l-teal-500",
    point: "bg-teal-500",
    fond: "bg-teal-50 dark:bg-teal-500/10 border-teal-300/70 dark:border-teal-500/30",
  },
  realise: {
    label: "Réalisé",
    badge: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/50",
    barre: "before:bg-emerald-500",
    bordureGauche: "border-l-emerald-500",
    point: "bg-emerald-500",
    fond: "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300/70 dark:border-emerald-500/30",
  },
  annule: {
    label: "Annulé",
    badge: "bg-destructive/20 text-destructive border-destructive/50",
    barre: "before:bg-destructive",
    bordureGauche: "border-l-destructive",
    point: "bg-destructive",
    fond: "bg-destructive/10 border-destructive/30",
  },
};

export const styleStatut = (s?: string | null): StyleStatut =>
  STATUT_STYLE[s ?? "planifie"] ?? STATUT_STYLE.planifie!;

const TYPES_LABELS: Record<string, string> = {
  visite: "Visite technique",
  installation: "Installation",
  maintenance: "Maintenance",
  sav: "SAV / dépannage",
  controle: "Contrôle / conformité",
};

export function libelleTypeChantier(type?: string | null, nature?: string | null): string {
  if (nature && nature.trim()) return nature.trim();
  if (type && TYPES_LABELS[type]) return TYPES_LABELS[type]!;
  return type?.trim() || "Intervention";
}

export type CompteurTechnicien = {
  id: string;
  nom: string;
  total: number;
  enCours: number;
  enPause: number;
};

export function compteursTechniciens(
  rdvs: ReadonlyArray<{ mission_technicien_id?: string | null; statut?: string | null }>,
  techniciens: ReadonlyArray<{ id: string; nom: string; actif?: boolean }>,
): { nonAffectes: number; parTechnicien: CompteurTechnicien[] } {
  const nonAffectes = rdvs.filter((r) => !r.mission_technicien_id).length;
  const parTechnicien = techniciens
    .filter((t) => t.actif !== false)
    .map((t) => {
      const siens = rdvs.filter((r) => r.mission_technicien_id === t.id);
      return {
        id: t.id,
        nom: t.nom,
        total: siens.length,
        enCours: siens.filter((r) => r.statut === "en_cours").length,
        enPause: siens.filter((r) => r.statut === "en_pause").length,
      };
    });
  return { nonAffectes, parTechnicien };
}