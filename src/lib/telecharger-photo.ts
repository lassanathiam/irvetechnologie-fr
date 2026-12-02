function nettoyerSegment(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/** Construit un nom de fichier propre pour une photo de chantier. */
export function nomFichierPhoto(
  clientNom: string | null | undefined,
  libelle: string | null | undefined,
  numero?: number,
): string {
  const client = nettoyerSegment(clientNom ?? "") || "chantier";
  const cat = nettoyerSegment(libelle ?? "") || "photo";
  const suffixe = numero && numero > 1 ? `-${numero}` : "";
  return `${client}-${cat}${suffixe}.jpg`;
}

/** Télécharge directement une photo sans ouvrir de dossier ZIP. */
export async function telechargerPhoto(url: string, nomFichier: string): Promise<void> {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Impossible de récupérer la photo.");
  const blob = await res.blob();
  const ext = blob.type === "image/png" ? ".png" : blob.type === "image/webp" ? ".webp" : ".jpg";
  const nom = nomFichier.replace(/\.[a-z0-9]+$/i, "") + ext;
  const objetUrl = URL.createObjectURL(blob);
  try {
    const lien = document.createElement("a");
    lien.href = objetUrl;
    lien.download = nom;
    lien.rel = "noopener";
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objetUrl), 1500);
  }
}