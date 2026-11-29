import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCriTotalPublic } from "@/lib/cri-total.functions";
import { QUESTIONS_CRI, PHOTOS_CRI } from "@/lib/cri-total";

export const Route = createFileRoute("/pv-total/$token")({
  head: () => ({ meta: [
    { title: "Votre PV TotalEnergies — IRVE Technologie" },
    { name: "description", content: "Consultez et téléchargez le compte-rendu de votre chantier TotalEnergies." },
    { property: "og:title", content: "Votre PV TotalEnergies — IRVE Technologie" },
    { property: "og:description", content: "Compte-rendu d’intervention avec photos et signatures disponibles." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  loader: ({ params }) => getCriTotalPublic({ data: { token: params.token } }),
  errorComponent: () => <p className="p-6 text-center">Ce lien de rapport est invalide ou indisponible.</p>,
  component: PvTotalPublic,
});
function PvTotalPublic() {
  const data = Route.useLoaderData();
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true; let objectUrl = "";
    void import("@/lib/cri-total-pdf").then(({ genererCriTotalPdf }) => genererCriTotalPdf({ rdv: data.rdv,
      valeurs: data.cri.valeurs as Record<string, string>, photos: data.photos,
      signatureTechnicien: data.cri.signature_technicien, signatureClient: data.cri.signature_client, dateCloture: data.dateCloture,
    })).then((blob) => { objectUrl = URL.createObjectURL(blob); if (active) setUrl(objectUrl); else URL.revokeObjectURL(objectUrl); }).catch(() => { if (active) setError(true); });
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [data]);
  return <main className="mx-auto max-w-5xl space-y-4 px-3 py-5">
    <h1 className="text-xl font-bold">PV TotalEnergies — {data.rdv.client_nom}</h1>
    {error ? <p className="text-destructive">Préparation du PDF impossible. Réessayez en rechargeant cette page.</p> : !url ? <Loader2 className="animate-spin" /> : <>
      <Button asChild><a href={url} download="PV-TotalEnergies.pdf"><Download /> Télécharger le PV</a></Button>
    </>}
    <p className="text-muted-foreground">{data.rdv.adresse} {data.rdv.cp_ville} · {data.dateCloture}</p>
    <dl className="divide-y divide-border">
      {Object.entries(data.cri.valeurs as Record<string, string>).filter(([, value]) => value).map(([key, value]) => <div key={key} className="grid gap-1 py-3 sm:grid-cols-2">
        <dt className="text-sm text-muted-foreground">{QUESTIONS_CRI.find((q) => q.id === key)?.label ?? ({ nom_client: "Client", resultat: "Résultat", commentaire_technicien: "Commentaire du technicien", nom_technicien: "Technicien" } as Record<string, string>)[key] ?? key.replaceAll("_", " ")}</dt>
        <dd className="break-words font-medium">{value}</dd>
      </div>)}
    </dl>
    <div className="grid grid-cols-2 gap-3">{data.photos.map((photo, i) => <figure key={`${photo.categorie}-${i}`}>
      <img src={photo.url} alt={PHOTOS_CRI.find((p) => p.categorie === photo.categorie)?.label ?? "Photo du chantier"} className="aspect-square w-full rounded object-cover" />
      <figcaption className="text-sm text-muted-foreground">{PHOTOS_CRI.find((p) => p.categorie === photo.categorie)?.label}</figcaption>
    </figure>)}</div>
    <div className="grid gap-4 sm:grid-cols-2">{([['Technicien', data.cri.signature_technicien], ['Client', data.cri.signature_client]] as const).map(([label, signature]) => <section key={label} className="border-t border-border pt-3">
      <h2 className="font-semibold">Signature {label.toLowerCase()}</h2>
      {signature ? <img src={signature} alt={`Signature ${label.toLowerCase()}`} className="h-24 max-w-full object-contain" /> : <p className="text-sm text-muted-foreground">Non signée</p>}
    </section>)}</div>
  </main>;
}