import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { listPhotosChantier } from "@/lib/planning.functions";

export type ChantierDossierItem = {
  id: string;
  client_nom: string;
  adresse?: string | null;
  cp_ville?: string | null;
  date_debut?: string | null;
  statut?: string | null;
  partenaire?: string | null;
  reseau_client?: string | null;
  technicien?: string | null;
};

function slugNom(texte: string) {
  return (
    texte
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "chantier"
  );
}

function telechargerBlob(blob: Blob, nom: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function TelechargerDossierRetour({
  chantiers,
  label,
  size = "sm",
  variant = "outline",
  className,
  disabled,
}: {
  chantiers: ChantierDossierItem[];
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "ghost";
  className?: string;
  disabled?: boolean;
}) {
  const lirePhotos = useServerFn(listPhotosChantier);
  const [busy, setBusy] = useState(false);

  async function lancer() {
    if (!chantiers.length || busy) return;
    setBusy(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let nbPhotos = 0;

      for (const [idx, c] of chantiers.entries()) {
        const prefix =
          chantiers.length > 1
            ? `${String(idx + 1).padStart(2, "0")}-${slugNom(c.client_nom)}/`
            : "";
        const resume = [
          `Client : ${c.client_nom}`,
          `Adresse : ${[c.adresse, c.cp_ville].filter(Boolean).join(" — ") || "—"}`,
          `Date : ${c.date_debut ? new Date(c.date_debut).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }) : "—"}`,
          `Statut : ${c.statut ?? "—"}`,
          `Donneur d'ordre : ${[c.partenaire, c.reseau_client].filter(Boolean).join(" · ") || "—"}`,
          `Technicien : ${c.technicien ?? "—"}`,
        ].join("\n");
        zip.file(`${prefix}resume-chantier.txt`, resume);

        const photos = await lirePhotos({ data: { rendezvous_id: c.id } });
        for (const [pIdx, p] of photos.entries()) {
          if (!p.url) continue;
          try {
            const res = await fetch(p.url);
            if (!res.ok) continue;
            const blob = await res.blob();
            const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : "jpg";
            const cat = slugNom(p.categorie || "photo");
            zip.file(`${prefix}photos/${String(pIdx + 1).padStart(2, "0")}-${cat}.${ext}`, blob);
            nbPhotos++;
          } catch {
            // Ignorer une photo inaccessible sans bloquer le reste du dossier
          }
        }
      }

      const archive = await zip.generateAsync({ type: "blob", compression: "STORE" });
      const nomFichier =
        chantiers.length === 1
          ? `dossier-${slugNom(chantiers[0]?.client_nom ?? "chantier")}.zip`
          : `dossiers-retours-${chantiers.length}-chantiers.zip`;
      telechargerBlob(archive, nomFichier);
      toast.success(
        nbPhotos > 0
          ? `Dossier téléchargé (${chantiers.length} chantier${chantiers.length > 1 ? "s" : ""}, ${nbPhotos} photo${nbPhotos > 1 ? "s" : ""}).`
          : `Dossier téléchargé (${chantiers.length} chantier${chantiers.length > 1 ? "s" : ""}, aucune photo enregistrée).`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Téléchargement impossible.");
    } finally {
      setBusy(false);
    }
  }

  const texte = label ?? (chantiers.length > 1 ? `Télécharger ${chantiers.length} dossiers` : "Dossier");

  return (
    <Button
      type="button"
      size={size}
      variant={variant}
      className={className}
      disabled={disabled || busy || !chantiers.length}
      onClick={() => void lancer()}
    >
      {busy ? <Loader2 className="animate-spin" /> : <Download />}
      {busy ? "Préparation…" : texte}
    </Button>
  );
}