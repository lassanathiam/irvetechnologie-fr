import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { ArrowLeft, CalendarDays, Download, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { ProShell } from "@/components/ProShell";
import { ApercuDocument } from "@/components/ApercuDocument";
import { Button } from "@/components/ui/button";
import { documentRecuEquipe, lireDepotEquipe } from "@/lib/transmissions-partenaires.functions";
import { depotALireAuto, depotRelisible } from "@/lib/lecture-depot";
import { TRANSMISSION_STATUTS, libelleNature } from "@/lib/transmissions-partenaires";

export const Route = createFileRoute("/_authenticated/documents-recus/$id")({
  head: () => ({
    meta: [
      { title: "Document reçu — Espace pro IRVE Technologie" },
      { name: "description", content: "Document déposé par un partenaire : original lisible et résultat de la lecture automatique." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DocumentRecuPage,
});

const quand = (iso: string | null, fin: string | null) =>
  iso
    ? `${new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${fin ? ` – ${fin}` : ""}`
    : "Date à confirmer";

function DocumentRecuPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const charger = useServerFn(documentRecuEquipe);
  const lire = useServerFn(lireDepotEquipe);
  const q = useQuery({ queryKey: ["document-recu", id], queryFn: () => charger({ data: { id } }) });
  const doc = q.data;

  const lecture = useMutation({
    mutationFn: async (relire: boolean) => {
      if (!doc) return null;
      // Un tableur est transformé en texte dans le navigateur, comme pour les imports du Planning.
      let texte: string | null = null;
      if (/\.(xlsx|xls|ods)$/i.test(doc.nom)) {
        const { texteFichierSansIA } = await import("@/lib/fichier-chantier-local");
        const rep = await fetch(doc.url);
        if (rep.ok) texte = (await texteFichierSansIA(new File([await rep.blob()], doc.nom)).catch(() => "")).slice(0, 200_000) || null;
      }
      return lire({ data: { id, texte, relire } });
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["document-recu", id] });
      void qc.invalidateQueries({ queryKey: ["transmissions-partenaires-equipe"] });
      void qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  // Lecture lancée toute seule à l'ouverture si elle n'a pas encore eu lieu : une seule fois par document.
  const lance = useRef(false);
  const commande = doc?.nature === "commande";
  const aLire = doc && !commande ? depotALireAuto(doc, Date.now()) : false;
  const { mutate } = lecture;
  useEffect(() => {
    if (!aLire || lance.current) return;
    lance.current = true;
    mutate(false);
  }, [aLire, mutate]);

  const r = doc?.resultat ?? null;
  const enCours = lecture.isPending || (doc?.lecture_statut === "en_cours" && !aLire);

  return (
    <ProShell>
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 sm:p-6">
        <Button asChild variant="ghost" size="sm">
          <Link to="/documents-recus"><ArrowLeft className="mr-1 size-4" /> Reçus des partenaires</Link>
        </Button>
        {q.isLoading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Chargement…</p>
        ) : q.error || !doc ? (
          <p role="alert" className="rounded-2xl border border-destructive/40 p-4 text-sm text-destructive">{q.error?.message ?? "Document non accessible."}</p>
        ) : (
          <>
            <header className="space-y-1">
              <h1 className="break-words font-display text-xl font-bold sm:text-2xl">{doc.partenaire} — {doc.nom}</h1>
              <p className="text-sm text-muted-foreground">
                {libelleNature(doc.nature)} · reçu le {new Date(doc.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })} · {TRANSMISSION_STATUTS[doc.statut as keyof typeof TRANSMISSION_STATUTS] ?? doc.statut}
              </p>
              {doc.chantier && <p className="text-sm">Chantier : <strong>{doc.chantier}</strong></p>}
              {doc.commentaire && <p className="whitespace-pre-wrap text-sm">Message du partenaire : {doc.commentaire}</p>}
            </header>

            <section className="space-y-3 rounded-2xl border border-primary/40 bg-card p-4" aria-live="polite">
              <h2 className="flex items-center gap-2 font-bold"><Sparkles className="size-5 text-primary" /> {commande ? "Bon de commande" : "Lecture automatique"}</h2>
              {commande ? (
                <div className="space-y-2 text-sm">
                  <p>{doc.reponse || "Ce bon de commande est à rapprocher de son chantier et de sa facture. Téléchargez-le ci-dessous, puis importez-le dans « Bons de commande »."}</p>
                  <Button asChild size="sm"><Link to="/attachements/commandes">Ouvrir Bons de commande</Link></Button>
                </div>
              ) : enCours ? (
                <p className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Lecture du document en cours… cela peut prendre une minute.</p>
              ) : r?.erreur ? (
                <p role="alert" className="text-sm text-destructive">{r.erreur}</p>
              ) : r ? (
                <div className="space-y-3 text-sm">
                  {r.resume && <p>{r.resume}</p>}
                  {r.crees.length > 0 && (
                    <div>
                      <p className="font-semibold">{r.crees.length} rendez-vous créé(s) dans le Planning :</p>
                      <ul className="mt-2 space-y-2">
                        {r.crees.map((c) => (
                          <li key={c.id} className="rounded-xl border border-border p-3">
                            <p className="font-semibold">{c.client_nom}</p>
                            <p>{quand(c.date_debut, c.creneau_fin)}</p>
                            <p className="text-muted-foreground">{[c.adresse, c.cp_ville].filter(Boolean).join(", ")}</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {r.existants.length > 0 && <div><p className="font-semibold">Déjà au planning, laissé(s) tel(s) quel(s) :</p><ul className="ml-5 list-disc">{r.existants.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                  {r.incomplets.length > 0 && <div><p className="font-semibold text-destructive">À créer à la main (nom ou adresse manquant) :</p><ul className="ml-5 list-disc">{r.incomplets.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}
                  {r.completes.length > 0 && <p>Ajouté sur le chantier : {r.completes.join(", ")}.</p>}
                  {doc.statut === "traite" && doc.nature === "fiche" && <p>La fiche est rangée sur le chantier.</p>}
                  {doc.statut === "en_attente" && r.crees.length === 0 && <p className="font-semibold">Aucun rendez-vous n’a été créé : ce document reste à traiter à la main.</p>}
                </div>
              ) : doc.reponse ? (
                <p className="text-sm">{doc.reponse}</p>
              ) : (
                <p className="text-sm text-muted-foreground">Ce document n’a pas été lu automatiquement.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm" variant="outline"><Link to="/planning"><CalendarDays className="mr-1 size-4" /> Ouvrir le Planning</Link></Button>
                {!commande && !enCours && depotRelisible(doc, Date.now()) && (r || doc.lecture_statut === "echec") && (
                  <Button size="sm" variant="outline" onClick={() => lecture.mutate(true)}><RefreshCw className="mr-1 size-4" /> Relire le document</Button>
                )}
              </div>
              {lecture.error && <p role="alert" className="text-sm text-destructive">{lecture.error.message}</p>}
            </section>

            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold">Document original</h2>
                <Button asChild size="sm" variant="outline"><a href={doc.url} download={doc.nom} target="_blank" rel="noreferrer"><Download className="mr-1 size-4" /> Télécharger l’original</a></Button>
              </div>
              <ApercuDocument url={doc.url} mime={doc.mime} nom={doc.nom} />
            </section>
          </>
        )}
      </div>
    </ProShell>
  );
}
