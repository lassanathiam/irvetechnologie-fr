import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { lienFicheTechnique, listFichesTechniques } from "@/lib/fiches-techniques.functions";
import { Button } from "@/components/ui/button";
import { MISSION_BLUE_CONTROL } from "./DetailsMissionButton";

/** Fiches techniques rangées sur un chantier. */
export function FichesChantier({ rendezvousId }: { rendezvousId: string }) {
  const lister = useServerFn(listFichesTechniques);
  const lien = useServerFn(lienFicheTechnique);
  const [ouverture, setOuverture] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["fiches-techniques", rendezvousId],
    queryFn: () => lister({ data: { rendezvous_id: rendezvousId } }),
    staleTime: 5 * 60 * 1000,
    // Les liens signés durent 1 h : on les renouvelle avant expiration.
    refetchInterval: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: 2,
    throwOnError: false,
  });
  if (q.isError && !q.data) return (
    <div className="mt-3" role="status">
      <p className="text-sm text-muted-foreground">Fiches techniques temporairement indisponibles.</p>
      <Button type="button" variant="outline" size="sm" onClick={() => void q.refetch()} disabled={q.isFetching} className="mt-2">
        {q.isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
        Réessayer
      </Button>
    </div>
  );
  if (!q.data?.length) return null;

  // Lien direct (ouverture immédiate, fiable sur téléphone et application installée)
  // tant que le lien signé est frais ; sinon on demande un lien neuf.
  const lienFrais = Date.now() - q.dataUpdatedAt < 45 * 60 * 1000;

  async function ouvrir(id: string) {
    // Fenêtre ouverte tout de suite (sinon bloquée sur téléphone), puis lien frais.
    const w = window.open("", "_blank");
    setOuverture(id);
    try {
      const { url } = await lien({ data: { id } });
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (e) {
      w?.close();
      toast.error(e instanceof Error ? e.message : "Ouverture impossible.");
    } finally {
      setOuverture(null);
    }
  }

  return (
    <div className="mt-3">
      <p className="text-xs text-muted-foreground">Fiches techniques</p>
      <ul className="mt-1 space-y-1">
        {q.data.map((f) => (
          <li key={f.id}>
            {f.url && lienFrais ? (
              <Button asChild variant="outline" className={`h-auto min-h-11 max-w-full justify-start whitespace-normal text-left font-semibold ${MISSION_BLUE_CONTROL}`}><a href={f.url} target="_blank" rel="noopener noreferrer" className="break-all">
                <FileText className="h-4 w-4 shrink-0" /> {f.nom}
              </a></Button>
            ) : (
              <Button variant="outline" type="button" onClick={() => ouvrir(f.id)} disabled={ouverture === f.id} className={`h-auto min-h-11 max-w-full justify-start whitespace-normal break-all text-left font-semibold ${MISSION_BLUE_CONTROL}`}>
                {ouverture === f.id ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <FileText className="h-4 w-4 shrink-0" />} {f.nom}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
