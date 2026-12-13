import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ClipboardList, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { retourTravauxAttachement } from "@/lib/attachements.functions";
import { listPhotosChantier, RETOUR_CATEGORIES_LABELS } from "@/lib/planning.functions";
import { normaliserArticlesRetour, TYPES_MAINTENANCE } from "@/lib/pre-attachement";
import { photosParEtape } from "@/lib/photos-etapes";
import { euro } from "@/lib/company";

/** Le même lecteur sur les propositions, les listes et la fiche ; aucune action terrain. */
export function RetourTravauxAttachement({ id, nom }: { id: string; nom: string }) {
  const [ouvert, setOuvert] = useState(false);
  return <span onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
    <Button size="sm" variant="outline" aria-label={`Voir le retour travaux de ${nom}`} onClick={() => setOuvert(true)}><ClipboardList className="h-4 w-4" /> Retour travaux</Button>
    <Dialog open={ouvert} onOpenChange={setOuvert}>
      {ouvert && <LectureRetour id={id} nom={nom} />}
    </Dialog>
  </span>;
}

function LectureRetour({ id, nom }: { id: string; nom: string }) {
  const lire = useServerFn(retourTravauxAttachement);
  const lirePhotos = useServerFn(listPhotosChantier);
  const retour = useQuery({ queryKey: ["retour-travaux-attachement", id], queryFn: () => lire({ data: { rendezvous_id: id } }), staleTime: 0 });
  const photos = useQuery({ queryKey: ["photos-chantier", id], queryFn: () => lirePhotos({ data: { rendezvous_id: id } }), staleTime: 0 });
  const [photoId, setPhotoId] = useState<string | null>(null);
  const r = retour.data;
  const articles = normaliserArticlesRetour(r?.retour_articles);
  const liste = photos.data ?? [];
  const selection = liste.find((p) => p.id === photoId);
  const ouiNon = (v: boolean | null) => v === true ? "Oui" : v === false ? "Non" : "Non renseigné";
  return <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
    <DialogHeader><DialogTitle>Retour travaux — {r?.client_nom || nom}</DialogTitle><DialogDescription>Consultation des saisies et photos enregistrées sur le chantier. Aucune modification, aucun envoi.</DialogDescription></DialogHeader>
    {retour.isPending ? <p role="status" className="flex gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Chargement du retour travaux…</p> : retour.isError ? <div role="alert"><p>{retour.error.message}</p><Button variant="outline" onClick={() => void retour.refetch()}>Réessayer</Button></div> : r && <div className="space-y-4 text-sm">
      <div className="rounded-md border border-border bg-muted/30 p-3 space-y-1"><p>{[r.adresse, r.cp_ville].filter(Boolean).join(", ")}</p><p>Intervenant : <strong>{r.technicien || "Non renseigné"}</strong> · {r.type || "Type non renseigné"}</p><p>{r.termine_at ? `Terminé le ${new Date(r.termine_at).toLocaleString("fr-FR")}` : "Chantier non clôturé"}</p><p>{r.retour_complete_at ? `Retour enregistré le ${new Date(r.retour_complete_at).toLocaleString("fr-FR")}` : "Aucun retour travaux enregistré"}</p></div>
      <section className="space-y-2"><h3 className="font-bold">Observations du terrain</h3><p className="whitespace-pre-wrap break-words">{r.retour_observations || "Aucune observation renseignée."}</p></section>
      <section className="space-y-2"><h3 className="font-bold">Travaux et métrage saisis</h3><p>Câble posé : <strong>{r.metrage_reel_m == null ? "Non renseigné" : `${r.metrage_reel_m} m`}</strong></p><p>Délestage : {ouiNon(r.retour_delestage)} · Répartiteur : {ouiNon(r.retour_repartiteur)}</p>{r.maintenance_type && <p>Maintenance : {TYPES_MAINTENANCE.find((t) => t.id === r.maintenance_type)?.label || r.maintenance_type}</p>}</section>
      <section className="space-y-2"><h3 className="font-bold">Articles saisis sur place ({articles.length})</h3>{articles.length ? <ul className="divide-y divide-border rounded-md border border-border">{articles.map((a, i) => <li key={`${a.code}-${i}`} className="flex flex-wrap justify-between gap-2 p-3"><span className="min-w-0 break-words font-semibold">{a.libelle}{a.tes ? " · TES" : ""}</span><span>{a.quantite} {a.unite || "unité(s)"} × {euro(a.prix_unitaire)}</span></li>)}</ul> : <p className="text-muted-foreground">Aucun article saisi sur place. Les lignes de l’attachement ne constituent pas une saisie terrain.</p>}</section>
    </div>}
    <section className="space-y-3"><h3 className="font-bold">Photos enregistrées ({liste.length})</h3>{photos.isPending ? <p role="status">Chargement des photos…</p> : photos.isError ? <div role="alert"><p>Impossible de charger les photos.</p><Button variant="outline" onClick={() => void photos.refetch()}>Réessayer les photos</Button></div> : !liste.length ? <p className="text-sm text-muted-foreground">Aucune photo enregistrée sur ce chantier.</p> : <>
      {selection?.url && <div className="space-y-2 rounded-md border border-border p-2"><img src={selection.url} alt={selection.legende || RETOUR_CATEGORIES_LABELS[selection.categorie] || selection.categorie} width={800} height={600} className="aspect-[4/3] max-h-[60dvh] w-full object-contain" /><Button size="sm" variant="outline" onClick={() => setPhotoId(null)}>Fermer la photo</Button></div>}
      {photosParEtape(liste.map((p) => p.categorie)).map((etape) => <div key={etape.id} className={`rounded-md border border-[var(--photo-tone)] bg-[var(--photo-soft)] p-3 ${etape.couleur}`}><h4 className="mb-2 text-sm font-semibold">{etape.numero} · {etape.nom}</h4><div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{liste.filter((p) => etape.categories.includes(p.categorie)).map((p) => <div key={p.id} className="min-w-0 space-y-1">{p.url ? <button type="button" aria-label={`Agrandir ${RETOUR_CATEGORIES_LABELS[p.categorie] || p.categorie}`} onClick={() => setPhotoId(p.id)} className="block w-full"><img src={p.url} alt={RETOUR_CATEGORIES_LABELS[p.categorie] || p.categorie} loading="lazy" width={240} height={180} className="aspect-[4/3] w-full rounded-md object-cover" /></button> : <p className="text-xs">Photo indisponible</p>}<p className="break-words text-xs text-muted-foreground">{RETOUR_CATEGORIES_LABELS[p.categorie] || p.categorie}{p.legende ? ` · ${p.legende}` : ""}</p></div>)}</div></div>)}
    </>}</section>
  </DialogContent>;
}