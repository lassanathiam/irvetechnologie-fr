import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Images, Loader2, X } from "lucide-react";
import { Button } from "./ui/button";
import { photosDossierPartenaire } from "@/lib/partenaires.functions";
import { RETOUR_CATEGORIES_LABELS } from "@/lib/planning.functions";
import { photosParEtape } from "@/lib/photos-etapes";

/** Galerie à l'écran des photos d'un chantier : rien n'est téléchargé, les photos s'ouvrent en grand au toucher. */
export function PhotosDossierPartenaire({ id, client, token, session }: { id: string; client: string; token: string; session: string }) {
  const charger = useServerFn(photosDossierPartenaire);
  const [ouvert, setOuvert] = useState(false);
  const [grand, setGrand] = useState<number | null>(null);
  const q = useQuery({
    queryKey: ["photos-dossier-partenaire", token, id],
    queryFn: () => charger({ data: { token, session, rendezvous_id: id } }),
    enabled: ouvert,
    staleTime: 20 * 60_000,
  });
  const photos = q.data ?? [];
  // Même ordre que sur le terrain : avant travaux, tableau, câble, borne, mise en service…
  const etapes = photosParEtape([...new Set(photos.map((p) => p.categorie))]);
  const ordonnees = etapes.flatMap((e) => e.categories.flatMap((c) => photos.filter((p) => p.categorie === c)));
  const libelle = (c: string) => RETOUR_CATEGORIES_LABELS[c] ?? "Autre photo";
  const actuelle = grand === null ? undefined : ordonnees[grand];

  useEffect(() => {
    if (grand === null) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") setGrand(null);
      if (e.key === "ArrowRight") setGrand((g) => (g === null ? g : Math.min(ordonnees.length - 1, g + 1)));
      if (e.key === "ArrowLeft") setGrand((g) => (g === null ? g : Math.max(0, g - 1)));
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [grand, ordonnees.length]);

  return (
    <div className="space-y-3">
      <Button type="button" variant="outline" className="min-h-11" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <Images /> {ouvert ? "Masquer les photos" : "Voir les photos"}
      </Button>
      {ouvert && (
        <section aria-label={`Photos du chantier ${client}`} className="rounded-xl border border-border bg-background p-3 space-y-4">
          {q.isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement des photos…</p>}
          {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
          {q.isSuccess && !photos.length && <p className="text-sm text-muted-foreground">Aucune photo enregistrée sur ce chantier pour le moment.</p>}
          {q.isSuccess && photos.length > 0 && <p className="text-sm font-semibold">{photos.length} photo{photos.length > 1 ? "s" : ""} · touchez une photo pour l’agrandir</p>}
          {etapes.map((e) => (
            <div key={e.id} className="space-y-2">
              <h4 className="text-sm font-bold">{e.nom}</h4>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {e.categories.flatMap((c) => photos.filter((p) => p.categorie === c)).map((p) => (
                  <li key={p.id} className="min-w-0">
                    <button type="button" onClick={() => setGrand(ordonnees.indexOf(p))} aria-label={`Agrandir : ${libelle(p.categorie)}`} className="block w-full overflow-hidden rounded-lg border border-border bg-muted hover:border-primary">
                      <img src={p.url} alt={libelle(p.categorie)} loading="lazy" className="aspect-square w-full object-cover" />
                    </button>
                    <p className="mt-1 break-words text-xs text-muted-foreground">{libelle(p.categorie)}{p.legende ? ` — ${p.legende}` : ""}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {actuelle && grand !== null && (
        <div role="dialog" aria-modal="true" aria-label="Photo agrandie" className="fixed inset-0 z-[3000] flex flex-col bg-black/95 text-white" onClick={() => setGrand(null)}>
          <div className="flex items-start justify-between gap-3 p-3" onClick={(e) => e.stopPropagation()}>
            <p className="min-w-0 break-words text-sm"><span className="font-semibold">{grand + 1} / {ordonnees.length}</span> · {libelle(actuelle.categorie)}{actuelle.legende ? ` — ${actuelle.legende}` : ""}</p>
            <button type="button" aria-label="Fermer la photo" onClick={() => setGrand(null)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/15"><X className="h-5 w-5" /></button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-3">
            <img src={actuelle.url} alt={libelle(actuelle.categorie)} className="max-h-full max-w-full object-contain" onClick={(e) => e.stopPropagation()} />
            {grand > 0 && <button type="button" aria-label="Photo précédente" onClick={(e) => { e.stopPropagation(); setGrand(grand - 1); }} className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/20"><ChevronLeft className="h-6 w-6" /></button>}
            {grand < ordonnees.length - 1 && <button type="button" aria-label="Photo suivante" onClick={(e) => { e.stopPropagation(); setGrand(grand + 1); }} className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/20"><ChevronRight className="h-6 w-6" /></button>}
          </div>
        </div>
      )}
    </div>
  );
}
