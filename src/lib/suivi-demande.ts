/**
 * Avancement d'une demande client, déduit de ses devis : c'est le client qui
 * accepte ou refuse, l'équipe ne fait que noter une réponse reçue par téléphone.
 */
export type DevisDeDemande = {
  statut: string;
  facture_id?: string | null;
  viewed_at?: string | null;
};

export type EtapeDemande =
  | "nouvelle"
  | "devis_a_faire"
  | "devis_prepare"
  | "devis_envoye"
  | "devis_consulte"
  | "accepte"
  | "facture"
  | "refuse"
  | "sans_suite";

export const ETAPES_DEMANDE: { cle: EtapeDemande; label: string; filtre: string }[] = [
  { cle: "nouvelle", label: "Nouvelle", filtre: "Nouvelles" },
  { cle: "devis_a_faire", label: "Devis à faire", filtre: "Devis à faire" },
  { cle: "devis_prepare", label: "Devis en préparation", filtre: "En préparation" },
  { cle: "devis_envoye", label: "Devis envoyé · réponse attendue", filtre: "Devis envoyés" },
  { cle: "devis_consulte", label: "Devis lu par le client", filtre: "Lus par le client" },
  { cle: "accepte", label: "Accepté par le client", filtre: "Acceptés" },
  { cle: "facture", label: "Facturé", filtre: "Facturés" },
  { cle: "refuse", label: "Refusé par le client", filtre: "Refusés" },
  { cle: "sans_suite", label: "Sans suite", filtre: "Sans suite" },
];

export function etapeDemande(status: string, devis: DevisDeDemande[]): EtapeDemande {
  if (status === "clos") return "sans_suite";
  if (devis.some((d) => d.facture_id)) return "facture";
  if (devis.some((d) => d.statut === "accepte")) return "accepte";
  if (status === "refuse") return "refuse";
  const envoyes = devis.filter((d) => d.statut === "envoye");
  if (envoyes.length) return envoyes.some((d) => d.viewed_at) ? "devis_consulte" : "devis_envoye";
  if (devis.length && devis.every((d) => d.statut === "refuse" || d.statut === "expire")) {
    return devis.some((d) => d.statut === "refuse") ? "refuse" : "devis_a_faire";
  }
  if (devis.length) return "devis_prepare";
  return status === "nouveau" ? "nouvelle" : "devis_a_faire";
}

/** Une demande encore ouverte attend une action de l'équipe ou une réponse du client. */
export function demandeOuverte(etape: EtapeDemande): boolean {
  return etape !== "refuse" && etape !== "sans_suite" && etape !== "facture";
}
