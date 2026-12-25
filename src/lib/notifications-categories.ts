/**
 * Deux boîtes distinctes : les demandes des clients (prospects, devis acceptés)
 * et l'exploitation de la plateforme (chantiers, partenaires, documents).
 */
export type CategorieNotification = "demandes" | "exploitation";

export const TYPES_DEMANDES = ["demande", "devis_accepte"] as const;

export function categorieNotification(type: string): CategorieNotification {
  return (TYPES_DEMANDES as readonly string[]).includes(type) ? "demandes" : "exploitation";
}

export const CATEGORIES_NOTIFICATION: { cle: CategorieNotification; label: string; aide: string }[] = [
  { cle: "demandes", label: "Demandes clients", aide: "Nouvelles demandes de devis et devis acceptés par un client." },
  { cle: "exploitation", label: "Exploitation", aide: "Chantiers, partenaires, documents signés et rendez-vous." },
];
