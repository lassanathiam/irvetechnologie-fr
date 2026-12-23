import { etatLienDossier, type ChantierLien } from "@/lib/lien-dossier";

const jour = (d: number | string) => new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

/** Accusé de téléchargement du dossier photos et validité du lien envoyé au donneur d'ordre. */
export default function EtatLienDossier({ chantier }: { chantier: ChantierLien }) {
  const { etat, limite } = etatLienDossier(chantier, Date.now());
  if (etat === "indisponible" || limite == null) return null;
  if (etat === "telecharge")
    return (
      <p className="basis-full text-sm font-semibold text-emerald-600 dark:text-emerald-400">
        Dossier téléchargé le {jour(chantier.photos_zip_downloaded_at ?? limite)}
        <span className="font-normal text-muted-foreground"> · lien {Date.now() > limite ? "expiré" : "valable"} {Date.now() > limite ? "depuis le" : "jusqu’au"} {jour(limite)}</span>
      </p>
    );
  if (etat === "expire")
    return <p className="basis-full text-sm font-semibold text-destructive">Lien expiré le {jour(limite)}, jamais téléchargé : « Renvoyer le dossier » le relance pour 30 jours.</p>;
  return <p className="basis-full text-sm font-semibold text-amber-600 dark:text-amber-400">Pas encore téléchargé · lien valable jusqu’au {jour(limite)}</p>;
}
