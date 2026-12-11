import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

const PAGES_MAX = 20;

/** Affiche un original directement dans la page : PDF dessiné page par page (lisible aussi sur téléphone), photo telle quelle. */
export function ApercuDocument({ url, mime, nom }: { url: string; mime: string | null; nom: string }) {
  const zone = useRef<HTMLDivElement | null>(null);
  const [etat, setEtat] = useState<"charge" | "pret" | "erreur">(mime === "application/pdf" ? "charge" : "pret");
  const [pages, setPages] = useState(0);

  useEffect(() => {
    if (mime !== "application/pdf") return;
    let annule = false;
    const cible = zone.current;
    void (async () => {
      try {
        const rep = await fetch(url);
        if (!rep.ok) throw new Error("fichier");
        const octets = new Uint8Array(await rep.arrayBuffer());
        const pdfjs = await import("pdfjs-dist");
        const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        const doc = await pdfjs.getDocument({ data: octets }).promise;
        try {
          if (annule || !cible) return;
          cible.replaceChildren();
          const total = Math.min(doc.numPages, PAGES_MAX);
          for (let i = 1; i <= total; i++) {
            const page = await doc.getPage(i);
            if (annule) return;
            const vue = page.getViewport({ scale: 2 });
            const canvas = document.createElement("canvas");
            canvas.width = vue.width;
            canvas.height = vue.height;
            canvas.className = "mb-3 h-auto w-full rounded-lg bg-white shadow-sm";
            canvas.setAttribute("role", "img");
            canvas.setAttribute("aria-label", `${nom} — page ${i}`);
            const ctx = canvas.getContext("2d");
            if (!ctx) throw new Error("dessin");
            await page.render({ canvasContext: ctx, viewport: vue }).promise;
            if (annule) return;
            cible.appendChild(canvas);
          }
          setPages(doc.numPages);
          setEtat("pret");
        } finally {
          void doc.destroy();
        }
      } catch {
        if (!annule) setEtat("erreur");
      }
    })();
    return () => { annule = true; };
  }, [url, mime, nom]);

  if (mime?.startsWith("image/")) return <img src={url} alt={nom} className="h-auto w-full rounded-lg border border-border bg-white" />;
  if (mime !== "application/pdf") return <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Ce type de fichier (tableur ou texte) ne s’affiche pas dans la page : utilisez « Télécharger l’original ».</p>;
  return (
    <div>
      {etat === "charge" && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Ouverture du document…</p>}
      {etat === "erreur" && <p role="alert" className="text-sm text-destructive">Le document ne s’affiche pas ici : utilisez « Télécharger l’original ».</p>}
      <div ref={zone} />
      {pages > PAGES_MAX && <p className="text-sm text-muted-foreground">Seules les {PAGES_MAX} premières pages sont affichées ({pages} au total).</p>}
    </div>
  );
}
