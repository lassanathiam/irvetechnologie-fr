import { useState } from "react";
import { Images, MapPin, Search } from "lucide-react";
import { PhotosDossierPartenaire } from "./PhotosDossierPartenaire";
import { dossierPartenaireTelechargeable } from "@/lib/dossier-partenaire";
import type { ComptePhotos } from "@/lib/partenaires.functions";

type Dossier = { id: string; client_nom: string; adresse: string; cp_ville?: string | null; date_debut: string; statut?: string | null; demarre_at?: string | null; probleme?: boolean | null };

/** Rubrique « Photos » : tous les chantiers qui ont des photos, au même endroit, sans avoir à chercher dans les dossiers. */
export function GaleriePhotosPartenaire({ dossiers, comptes, token, session }: { dossiers: Dossier[]; comptes: Record<string, ComptePhotos> | undefined; token: string; session: string }) {
  const [texte, setTexte] = useState("");
  const nombre = (id: string) => comptes?.[id]?.total ?? 0;
  const avecPhotos = dossiers.filter((d) => nombre(d.id) > 0 && dossierPartenaireTelechargeable(d)).sort((a, b) => b.date_debut.localeCompare(a.date_debut));
  const mot = texte.trim().toLowerCase();
  const visibles = mot ? avecPhotos.filter((d) => `${d.client_nom} ${d.adresse} ${d.cp_ville ?? ""}`.toLowerCase().includes(mot)) : avecPhotos;
  const total = avecPhotos.reduce((s, d) => s + nombre(d.id), 0);
  return (
    <section aria-label="Photos des chantiers" className="space-y-4">
      <div className="rounded-2xl bg-linear-to-r from-violet-600 to-fuchsia-500 p-4 text-white shadow-md sm:p-6">
        <h2 className="flex items-center gap-2 text-xl font-extrabold sm:text-2xl"><Images className="size-6 shrink-0" />Photos des chantiers</h2>
        <p className="mt-2 text-sm text-white/90">Toutes les photos prises sur vos chantiers, à regarder directement à l’écran. Touchez « Voir les photos » sur un chantier.</p>
        <p className="mt-3 flex flex-wrap gap-2 text-sm font-bold"><span className="rounded-full bg-white/20 px-3 py-1">{avecPhotos.length} chantier{avecPhotos.length > 1 ? "s" : ""} avec photos</span><span className="rounded-full bg-white/20 px-3 py-1">{total} photo{total > 1 ? "s" : ""}</span></p>
      </div>
      {avecPhotos.length > 3 && (
        <label className="relative block">
          <span className="sr-only">Rechercher un chantier</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Rechercher un client ou une ville" className="min-h-12 w-full rounded-xl border border-violet-200 bg-card pl-9 pr-3" />
        </label>
      )}
      {!avecPhotos.length && <p className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm">Aucune photo pour le moment. Elles apparaîtront ici dès qu’un chantier démarré en contient.</p>}
      {avecPhotos.length > 0 && !visibles.length && <p className="text-sm text-muted-foreground">Aucun chantier ne correspond à cette recherche.</p>}
      <ul className="space-y-3">
        {visibles.map((d) => (
          <li key={d.id} className="min-w-0 space-y-3 rounded-xl border border-border border-l-4 border-l-violet-500 bg-card p-4 shadow-xs">
            <div className="min-w-0">
              <p className="font-bold break-words">{d.client_nom}</p>
              <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" /><span className="min-w-0 break-words">{[d.adresse, d.cp_ville].filter(Boolean).join(", ")}</span></p>
              <p className="mt-1 text-sm text-muted-foreground">{new Date(d.date_debut).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long" })}</p>
            </div>
            <PhotosDossierPartenaire id={d.id} client={d.client_nom} token={token} session={session} nombre={nombre(d.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
