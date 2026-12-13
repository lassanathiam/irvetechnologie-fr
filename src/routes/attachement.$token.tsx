import { titreAttachement } from "@/lib/attachement-titre";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CheckCircle2, Loader2, MessageSquareText, Plus, Printer, Send, SlidersHorizontal, Trash2, XCircle } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { messageAOuvrir, montantSupplement, saisieSupplement } from "@/lib/message-attachement";
import { AttachementPrint } from "@/components/AttachementPrint";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { COMPANY, euro } from "@/lib/company";
import { accorderSupplementPublic, getAttachementPublic, proposerValorisationPublic, repondreAttachementPublic } from "@/lib/attachements-public.functions";

export const Route = createFileRoute("/attachement/$token")({
  head: () => ({ meta: [{ title: "Attachement de travaux — IRVE Technologie" }, { name: "description", content: "Consultez, valorisez et validez votre attachement de travaux." }, { name: "robots", content: "noindex, nofollow" }, { property: "og:title", content: "Attachement de travaux — IRVE Technologie" }, { property: "og:description", content: "Consultation privée d’un attachement de travaux." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: PublicAttachment,
});

type EditLine = { key: string; libelle: string; description: string; quantite: string; prix: string };
const newLine = (): EditLine => ({ key: crypto.randomUUID(), libelle: "", description: "", quantite: "1", prix: "" });

function PublicAttachment() {
  const { token } = Route.useParams(); const qc = useQueryClient();
  const getFn = useServerFn(getAttachementPublic); const replyFn = useServerFn(repondreAttachementPublic); const proposeFn = useServerFn(proposerValorisationPublic);
  const [name, setName] = useState(""); const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState(false); const [comment, setComment] = useState(""); const [lines, setLines] = useState<EditLine[]>([]);
  const query = useQuery({ queryKey: ["attachement-public", token], queryFn: () => getFn({ data: { token } }), retry: false });
  const reply = useMutation({ mutationFn: (decision: "accepte" | "refuse") => replyFn({ data: { token, decision, signataire_nom: name } }), onSuccess: () => { setError(null); void qc.invalidateQueries({ queryKey: ["attachement-public", token] }); }, onError: (e) => setError(e instanceof Error ? e.message : "Réponse impossible.") });
  const propose = useMutation({
    mutationFn: () => proposeFn({ data: { token, signataire_nom: name, commentaire: comment, lignes: lines.map((l) => ({ libelle: l.libelle, description: l.description || null, quantite: Number(l.quantite), prix_unitaire: Number(l.prix) })) } }),
    onSuccess: () => { setError(null); setMode(false); void qc.invalidateQueries({ queryKey: ["attachement-public", token] }); },
    onError: (e) => setError(e instanceof Error ? e.message : "Proposition impossible."),
  });

  const supplementFn = useServerFn(accorderSupplementPublic);
  const [fenetreFermee, setFenetreFermee] = useState(false); const [montant, setMontant] = useState(""); const [note, setNote] = useState(""); const [accorde, setAccorde] = useState(false);
  const saisie = saisieSupplement.safeParse({ signataire_nom: name, note, montant: Number(montant.replace(",", ".")) });
  const accorder = useMutation({
    mutationFn: () => { if (!saisie.success) throw new Error(saisie.error.issues[0]?.message ?? "Saisie incomplète."); return supplementFn({ data: { token, ...saisie.data } }); },
    onSuccess: () => { setError(null); setAccorde(true); void qc.invalidateQueries({ queryKey: ["attachement-public", token] }); },
    onError: (e) => setError(e instanceof Error ? e.message : "Envoi impossible."),
  });

  if (query.isLoading) return <main className="grid min-h-screen place-items-center"><Loader2 className="animate-spin text-primary" /></main>;
  if (!query.data) return <main className="grid min-h-screen place-items-center px-6 text-center"><div><BrandLogo className="mx-auto h-16 w-16" /><h1 className="mt-5 text-2xl font-bold">Lien invalide</h1><p className="text-muted-foreground">Contactez {COMPANY.raisonSociale} au {COMPANY.telephone}.</p></div></main>;
  const { attachement: a, items, proposition } = query.data as any;
  const answered = ["accepte", "refuse", "facture"].includes(a.statut);
  const annule = a.statut === "annule";
  const majApresEnvoi = Boolean(a.sent_at && a.updated_at && new Date(a.updated_at).getTime() > new Date(a.sent_at).getTime() + 120000);
  const pending = proposition && proposition.statut === "en_attente";
  const canPropose = Boolean(a.proposition_autorisee) && !answered && !annule && !pending;
  const messageEquipe = messageAOuvrir(a, proposition);
  const supplementAttente = pending ? montantSupplement(proposition) : 0;
  const total = lines.reduce((sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix) || 0), 0);
  const openEditor = () => { setLines((items ?? []).map((item: any) => ({ key: crypto.randomUUID(), libelle: item.libelle ?? "", description: item.description ?? "", quantite: String(Number(item.quantite)), prix: String(Number(item.prix_unitaire)) })) as EditLine[]); setMode(true); };
  const patch = (key: string, field: keyof EditLine, value: string) => setLines((ls) => ls.map((l) => l.key === key ? { ...l, [field]: value } : l));
  const invalid = name.trim().length < 2 || comment.trim().length < 3 || !lines.length || lines.some((l) => !l.libelle.trim() || !(Number(l.quantite) > 0));

  return <main className="min-h-screen bg-background"><header className="print:hidden border-b border-border bg-card"><div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4"><BrandLogo className="h-11 w-11" /><div><strong>IRVE Technologie</strong><div className="text-xs uppercase text-primary">Attachement · Ticket {a.numero_ticket}</div><div className="text-sm font-semibold">{titreAttachement(a)}</div></div><Button className="ml-auto" variant="outline" onClick={() => window.print()}><Printer /> Imprimer / PDF</Button></div></header><div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
  {annule ? <div className="print:hidden rounded-md border-2 border-destructive bg-destructive/10 p-4"><strong>Attachement annulé par IRVE Technologie</strong><p className="text-sm text-muted-foreground">Ce document n’est plus valable. Un nouvel attachement vous sera transmis si les travaux sont revalorisés.</p></div> : null}
  {!annule && a.statut === "facture" ? <div className="print:hidden rounded-md border border-primary/40 bg-primary/10 p-4"><strong>Attachement facturé</strong><p className="text-sm text-muted-foreground">La facture correspondante vous a été adressée.</p></div> : null}
  {!annule && majApresEnvoi ? <div className="print:hidden rounded-md border-2 border-orange-500/60 bg-orange-500/15 p-4"><strong className="text-orange-400">Document mis à jour le {new Date(a.updated_at).toLocaleString("fr-FR")}</strong><p className="text-sm text-muted-foreground">Vous consultez la version la plus récente : elle peut différer de l’e-mail que vous avez reçu.</p></div> : null}
  <p className="print:hidden text-xs text-muted-foreground">Statut : <strong>{({ brouillon: "En préparation", envoye: "Envoyé pour validation", propose: "Valorisation proposée", accepte: "Accepté", refuse: "Refusé", facture: "Facturé", annule: "Annulé" } as Record<string, string>)[a.statut] ?? a.statut}</strong>{a.sent_at ? ` · Envoyé le ${new Date(a.sent_at).toLocaleDateString("fr-FR")}` : ""}{a.updated_at ? ` · Dernière mise à jour le ${new Date(a.updated_at).toLocaleString("fr-FR")}` : ""}</p>
  {answered && <div className={`print:hidden rounded-md border-2 p-4 ${a.statut === "refuse" ? "border-destructive/60 bg-destructive/15" : "border-primary/60 bg-primary/15"}`}><strong className={a.statut === "refuse" ? "text-destructive" : "text-primary"}>{a.statut === "refuse" ? "Attachement refusé" : "Attachement accepté"}</strong>{a.signataire_nom ? <p className="text-sm text-muted-foreground">Réponse de {a.signataire_nom}</p> : null}</div>}
  {pending && (supplementAttente > 0
    ? <div className="print:hidden rounded-md border-2 border-neon-cyan/60 bg-neon-cyan/15 p-4"><strong className="text-neon-cyan">Supplément de {euro(supplementAttente)} HT accordé — en attente de validation par IRVE Technologie</strong><p className="text-sm text-muted-foreground">Accordé par {proposition.signataire_nom}. Il sera ajouté à l’attachement dès sa validation.</p></div>
    : <div className="print:hidden rounded-md border-2 border-neon-cyan/60 bg-neon-cyan/15 p-4"><strong className="text-neon-cyan">Valorisation proposée — en attente de validation par IRVE Technologie</strong><p className="text-sm text-muted-foreground">{euro(Number(proposition.total_ht))} HT proposés par {proposition.signataire_nom}.</p></div>)}
  {messageEquipe ? <div className="print:hidden flex flex-wrap items-center gap-3 rounded-md border-2 border-amber-500/60 bg-amber-500/10 p-4"><MessageSquareText className="h-5 w-5 shrink-0 text-amber-600" /><div className="min-w-0 flex-1"><strong>Message d’IRVE Technologie sur cet attachement</strong><p className="line-clamp-2 whitespace-pre-line text-sm text-muted-foreground">{messageEquipe}</p></div><Button variant="outline" onClick={() => setFenetreFermee(false)}>Lire et répondre</Button></div> : null}
  <Dialog open={(Boolean(messageEquipe) || accorde) && !fenetreFermee} onOpenChange={(o) => { setFenetreFermee(!o); if (!o) setAccorde(false); }}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader><DialogTitle>Message d’IRVE Technologie</DialogTitle><DialogDescription>Attachement {titreAttachement(a)} · {euro(Number(a.total_ht))} HT</DialogDescription></DialogHeader>
      {accorde ? <div className="space-y-4"><p className="rounded-md border border-primary/40 bg-primary/10 p-3 text-sm"><strong>Merci, votre réponse est transmise.</strong> Le supplément sera ajouté à l’attachement dès sa validation par IRVE Technologie.</p><Button className="w-full" onClick={() => { setFenetreFermee(true); setAccorde(false); }}>Voir l’attachement</Button></div> : <div className="space-y-4">
        <p className="whitespace-pre-line rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-sm">{messageEquipe}</p>
        <p className="text-sm text-muted-foreground">Vous pouvez accorder un supplément : il s’ajoute au montant de l’attachement.</p>
        <label className="block text-xs text-muted-foreground">Montant accordé en supplément (€ HT)<Input className="mt-1.5" inputMode="decimal" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="Ex. 80" /></label>
        <label className="block text-xs text-muted-foreground">Note<Textarea className="mt-1.5" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. Accord pour le temps supplémentaire de tirage" /></label>
        <label className="block text-xs text-muted-foreground">Votre nom et prénom<Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {saisie.success ? <p className="text-sm">Nouveau total de l’attachement : <strong>{euro(Number(a.total_ht) + saisie.data.montant)} HT</strong></p> : null}
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setFenetreFermee(true)}>Fermer sans répondre</Button><Button disabled={!saisie.success || accorder.isPending} onClick={() => accorder.mutate()}>{accorder.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Accorder ce supplément</Button></div>
      </div>}
    </DialogContent>
  </Dialog>
  {proposition && proposition.statut === "refusee" && !answered ? <div className="print:hidden rounded-md border border-destructive/40 bg-destructive/10 p-4"><strong>Votre proposition de valorisation n’a pas été retenue</strong><p className="text-sm text-muted-foreground">L’attachement ci-dessous reste la version applicable. Vous pouvez en proposer une nouvelle.</p></div> : null}
  <AttachementPrint doc={a} items={items} />

  {mode ? <section className="print:hidden rounded-md border border-primary/40 bg-card p-5 space-y-4">
    <h2 className="font-bold">Proposer une valorisation</h2>
    <p className="text-sm text-muted-foreground">Ajustez les quantités et les prix, ajoutez ou retirez des lignes. Votre proposition est transmise à IRVE Technologie pour validation.</p>
    <div className="space-y-3">{lines.map((line) => <div key={line.key} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1.3fr_1.4fr_.5fr_.7fr_auto]">
      <Input aria-label="Travaux" placeholder="Travaux" value={line.libelle} onChange={(e) => patch(line.key, "libelle", e.target.value)} />
      <Input aria-label="Description" placeholder="Description" value={line.description} onChange={(e) => patch(line.key, "description", e.target.value)} />
      <Input aria-label="Quantité" type="number" min="0.01" step="0.01" value={line.quantite} onChange={(e) => patch(line.key, "quantite", e.target.value)} />
      <Input aria-label="Prix HT" type="number" min="0" step="0.01" value={line.prix} onChange={(e) => patch(line.key, "prix", e.target.value)} />
      <Button variant="ghost" size="icon" aria-label="Supprimer la ligne" onClick={() => setLines(lines.length > 1 ? lines.filter((l) => l.key !== line.key) : [newLine()])}><Trash2 /></Button>
    </div>)}<Button variant="outline" onClick={() => setLines([...lines, newLine()])}><Plus /> Ajouter une ligne</Button></div>
    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom et prénom du chargé d’affaires" />
    <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Expliquez vos ajustements (obligatoire)" />
    <div className="flex flex-wrap items-center justify-between gap-3"><strong>Total proposé : {euro(total)} HT</strong><div className="flex gap-2"><Button variant="outline" onClick={() => setMode(false)}>Annuler</Button><Button disabled={invalid || propose.isPending} onClick={() => propose.mutate()}>{propose.isPending ? <Loader2 className="animate-spin" /> : <Send />} Envoyer ma proposition</Button></div></div>
    {error && <p className="text-sm text-destructive">{error}</p>}
  </section> : <>
    {a.validation_requise && !answered && !annule && !pending ? <section className="print:hidden rounded-md border border-border bg-card p-5 space-y-4"><h2 className="font-bold">Valider cet attachement</h2><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom et prénom du signataire" /><div className="flex flex-wrap gap-3"><Button disabled={name.trim().length < 2 || reply.isPending} onClick={() => reply.mutate("accepte")}><CheckCircle2 /> Accepter l’attachement</Button><Button variant="outline" disabled={name.trim().length < 2 || reply.isPending} onClick={() => reply.mutate("refuse")}><XCircle /> Refuser</Button></div>{error && <p className="text-sm text-destructive">{error}</p>}</section> : null}
    {canPropose ? <section className="print:hidden rounded-md border border-border bg-card p-5 space-y-3"><h2 className="font-bold">La valorisation ne correspond pas ?</h2><p className="text-sm text-muted-foreground">Proposez vos propres quantités et prix : nous les validons de notre côté avant facturation.</p><Button variant="outline" onClick={openEditor}><SlidersHorizontal /> Proposer une valorisation</Button></section> : null}
  </>}
  </div></main>;
}
