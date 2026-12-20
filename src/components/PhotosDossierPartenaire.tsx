import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Images, Loader2, Trash2, X } from "lucide-react";
import { Button } from "./ui/button";
import { PHOTO_CATEGORIES_LABELS, photosDossierPartenaire, supprimerPiecePartenaire } from "@/lib/partenaires.functions";
import { RETOUR_CATEGORIES_LABELS } from "@/lib/planning.functions";
import { photosParEtape } from "@/lib/photos-etapes";

/** Galerie à l'écran des photos d'un chantier : rien n'est téléchargé, les photos s'ouvrent en grand au toucher. */
export function PhotosDossierPartenaire({ id, client, token, session, nombre }: { id: string; client: string; token: string; session: string; nombre?: number }) {
  const charger = useServerFn(photosDossierPartenaire), retirer = useServerFn(supprimerPiecePartenaire), qc = useQueryClient();
  const [ouvert, setOuvert] = useState(false);
  const [retrait, setRetrait] = useState<string | null>(null), [erreur, setErreur] = useState("");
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
  const libelle = (c: string) => RETOUR_CATEGORIES_LABELS[c] ?? (PHOTO_CATEGORIES_LABELS as Record<string, string>)[c] ?? "Autre photo";
  async function supprimer(photoId: string, nom: string) {
    if (!window.confirm(`Supprimer la photo « ${nom} » du dossier ${client} ? Cette action est définitive.`)) return;
    setErreur(""); setRetrait(photoId); setGrand(null);
    try {
      await retirer({ data: { token, session, nature: "photo", id: photoId, confirmer: true } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["photos-dossier-partenaire", token, id] }), qc.invalidateQueries({ queryKey: ["photos-partenaire", token] })]);
    } catch (e) { setErreur(e instanceof Error ? e.message : "Suppression impossible."); }
    finally { setRetrait(null); }
  }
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
      <Button type="button" className="min-h-12 w-full justify-center gap-2 bg-violet-600 text-base font-bold text-white shadow-md hover:bg-violet-700 sm:w-auto" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <Images className="size-5" /> {ouvert ? "Masquer les photos" : "Voir les photos"}
        {!ouvert && nombre !== undefined && <span className="rounded-full bg-white px-2 py-0.5 text-sm font-extrabold text-violet-700">{nombre}</span>}
      </Button>
      {ouvert && (
        <section aria-label={`Photos du chantier ${client}`} className="rounded-xl border-2 border-violet-200 bg-violet-50 p-3 space-y-4">
          {q.isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement des photos…</p>}
          {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
          {erreur && <p role="alert" className="text-sm font-semibold text-destructive">{erreur}</p>}
          {q.isSuccess && !photos.length && <p className="text-sm text-muted-foreground">Aucune photo enregistrée sur ce chantier pour le moment.</p>}
          {q.isSuccess && photos.length > 0 && <p className="text-sm font-semibold">{photos.length} photo{photos.length > 1 ? "s" : ""} · touchez une photo pour l’agrandir</p>}
          {etapes.map((e) => (
            <div key={e.id} className="space-y-2">
              <h4 className="inline-flex rounded-full bg-violet-600 px-3 py-1 text-sm font-bold text-white">{e.nom}</h4>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {e.categories.flatMap((c) => photos.filter((p) => p.categorie === c)).map((p) => (
                  <li key={p.id} className="min-w-0">
                    <button type="button" onClick={() => setGrand(ordonnees.indexOf(p))} aria-label={`Agrandir : ${libelle(p.categorie)}`} className="block w-full overflow-hidden rounded-lg border-2 border-white bg-muted shadow-sm hover:border-violet-500">
                      <img src={p.url} alt={libelle(p.categorie)} loading="lazy" className="aspect-square w-full object-cover" />
                    </button>
                    <p className="mt-1 break-words text-xs text-muted-foreground">{libelle(p.categorie)}{p.legende ? ` — ${p.legende}` : ""}</p>
                    {p.supprimable && <button type="button" disabled={retrait !== null} onClick={() => void supprimer(p.id, libelle(p.categorie))} aria-label={`Supprimer la photo : ${libelle(p.categorie)}`} className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-destructive/40 bg-white px-3 text-xs font-semibold text-destructive hover:bg-destructive/10">{retrait === p.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />} Supprimer</button>}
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
