import { statutAttachement } from "@/lib/attachement-classement";
import { titreAttachement } from "@/lib/attachement-titre";
import { useEnvoiConfirme } from "@/lib/confirm-envoi";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Ban, CalendarClock, CheckCircle2, ChevronDown, ChevronUp, Copy, Loader2, Mail, Pencil, Plus, Printer, Receipt, RotateCcw, Save, Trash2, X } from "lucide-react";
import { LignesAttachement, optionsChantiers } from "@/components/LignesAttachement";
import { CreerAttachementTs } from "@/components/CreerAttachementTs";
import { RetourTravauxAttachement } from "@/components/RetourTravauxAttachement";
import { ProShell } from "@/components/ProShell";
import { AttachementPrint } from "@/components/AttachementPrint";
import { TelechargerAttachements } from "@/components/TelechargerAttachements";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { changerStatutAttachement, convertirAttachementEnFacture, definirMessageAttachement, envoyerAttachement, getAttachement, supprimerAttachement, traiterPropositionAttachement, updateAttachement } from "@/lib/attachements.functions";
import { euro } from "@/lib/company";
import { totalTes } from "@/lib/attachement-tes";
import { MESSAGE_CLIENT_MAX, montantSupplement } from "@/lib/message-attachement";
import { listBordereau, listChantiersAAttacher, listDonneurs } from "@/lib/bordereau.functions";
import { receptionnerChantiers } from "@/lib/planning.functions";
import { toast } from "sonner";
import { ChoixMarcheIcr } from "@/components/ChoixMarcheIcr";
import { cleBordereau, prixIcrParMarche, type MarcheIcr, prixDuClient } from "@/lib/bordereau-donneur";

export const Route = createFileRoute("/_authenticated/attachements/$id")({
  head: () => ({ meta: [{ title: "Attachement de travaux — IRVE Technologie" }, { name: "description", content: "Consulter, modifier, envoyer et convertir un attachement de pose de bornes ou de travaux." }, { name: "robots", content: "noindex" }, { property: "og:title", content: "Attachement de travaux — IRVE Technologie" }, { property: "og:description", content: "Consultation d’un attachement de pose de bornes ou de travaux." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: AttachementDetail,
});

type Line = { key: string; libelle: string; description: string; quantite: string; prix: string; rendezvous_id?: string | null; tes?: boolean };
const newLine = (): Line => ({ key: crypto.randomUUID(), libelle: "", description: "", quantite: "1", prix: "" });
const addDays = (date: string, days: number) => { const d = new Date(`${date}T00:00:00`); if (Number.isNaN(d.getTime())) return date; d.setDate(d.getDate() + days); return d.toISOString().slice(0, 10); };
const diffDays = (from: string, to: string) => { const a = new Date(`${from}T00:00:00`).getTime(); const b = new Date(`${to}T00:00:00`).getTime(); const n = Math.round((b - a) / 864e5); return Number.isFinite(n) && n > 0 ? n : 60; };

function AttachementDetail() {
  const { id } = Route.useParams(); const qc = useQueryClient(); const navigate = useNavigate();
  const getFn = useServerFn(getAttachement); const sendFn = useEnvoiConfirme(envoyerAttachement, "Confirmer l'envoi de l'attachement ?"); const convertFn = useServerFn(convertirAttachementEnFacture);
  const updateFn = useServerFn(updateAttachement); const deleteFn = useServerFn(supprimerAttachement); const traiterFn = useServerFn(traiterPropositionAttachement);
  const donneursFn = useServerFn(listDonneurs);
  const donneurs = useQuery({ queryKey: ["donneurs-ordre"], queryFn: () => donneursFn() });
  const bordereauFn = useServerFn(listBordereau);
  const bordereau = useQuery({ queryKey: ["bordereau"], queryFn: () => bordereauFn() });
  const query = useQuery({ queryKey: ["attachement", id], queryFn: () => getFn({ data: { id } }), retry: 1 });
  const [message, setMessage] = useState(""); const [feedback, setFeedback] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const [edit, setEdit] = useState(false); const [confirmFermer, setConfirmFermer] = useState(false); const [delai, setDelai] = useState(60);
  const chantiersFn = useServerFn(listChantiersAAttacher);
  /** Chantiers terminés pas encore attachés, proposés sur chaque ligne en modification. */
  const aRelier = useQuery({ queryKey: ["chantiers-a-relier"], queryFn: () => chantiersFn({ data: { tous: true } }), enabled: edit });
  const [marcheIcr, setMarcheIcr] = useState<MarcheIcr | null>(null);
  const [form, setForm] = useState<any>(null); const [lines, setLines] = useState<Line[]>([newLine()]);

  useEffect(() => {
    const data = query.data; if (!data) return;
    const a: any = data.attachement;
    setForm({
      client_nom: a.client_nom ?? "", client_email: a.client_email ?? "", client_telephone: a.client_telephone ?? "",
      client_adresse: a.client_adresse ?? "", client_cp_ville: a.client_cp_ville ?? "", numero_ticket: a.numero_ticket ?? "",
      numero_affaire: a.numero_affaire ?? "", bon_commande: a.bon_commande ?? "", objet: a.objet ?? "",
      date_emission: a.date_emission, date_echeance: a.date_echeance, autoliquidation: cleBordereau(a.client_nom) === "icr" ? false : Boolean(a.autoliquidation),
      validation_requise: Boolean(a.validation_requise), proposition_autorisee: a.proposition_autorisee !== false, notes: a.notes ?? "",
    });
    setDelai(diffDays(a.date_emission, a.date_echeance));
    setLines((data.items ?? []).map((item: any) => ({ key: crypto.randomUUID(), libelle: item.libelle ?? "", description: item.description ?? "", quantite: String(Number(item.quantite)), prix: String(Number(item.prix_unitaire)), rendezvous_id: item.rendezvous_id ?? null, tes: Boolean(item.tes) })));
    setMessage((m) => m || data.message_suggestion || "");
  }, [query.data]);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ["attachement", id] }); void qc.invalidateQueries({ queryKey: ["attachements"] }); };
  const send = useMutation({ mutationFn: () => sendFn({ data: { id, message: message || null } }), onSuccess: (r) => { setError(null); setFeedback(r.sent ? "Attachement envoyé par e-mail." : "E-mail non envoyé."); refresh(); }, onError: (e) => setError(e instanceof Error ? e.message : "Envoi impossible.") });
  const convert = useMutation({ mutationFn: () => convertFn({ data: { id } }), onSuccess: (r) => { refresh(); navigate({ to: "/factures/$id", params: { id: r.id } }); }, onError: (e) => setError(e instanceof Error ? e.message : "Conversion impossible.") });
  const save = useMutation({
    mutationFn: () => updateFn({ data: { id, ...form, client_email: form.client_email || null, client_telephone: form.client_telephone || null, client_adresse: form.client_adresse || null, client_cp_ville: form.client_cp_ville || null, numero_affaire: form.numero_affaire || null, bon_commande: form.bon_commande || null, objet: form.objet || null, notes: form.notes || null, rendezvous_id: null, items: lines.map((l: any) => ({ rendezvous_id: l.rendezvous_id ?? null, libelle: l.libelle, description: l.description || null, quantite: Number(l.quantite), prix_unitaire: Number(l.prix), tes: Boolean(l.tes) })) } }),
    onSuccess: () => { setError(null); setFeedback("Modifications enregistrées."); setEdit(false); refresh(); void qc.invalidateQueries({ queryKey: ["chantiers-a-relier"] }); void qc.invalidateQueries({ queryKey: ["suivi-chantiers"] }); },
    onError: (e) => setError(e instanceof Error ? e.message : "Enregistrement impossible."),
  });
  const remove = useMutation({ mutationFn: () => deleteFn({ data: { id } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["attachements"] }); navigate({ to: "/attachements" }); }, onError: (e) => setError(e instanceof Error ? e.message : "Suppression impossible.") });
  const traiter = useMutation({ mutationFn: (v: { proposition_id: string; decision: "accepter" | "refuser" }) => traiterFn({ data: v }), onSuccess: (r) => { setError(null); setFeedback(r.decision === "accepter" ? "Réponse du client validée : l’attachement est mis à jour." : "Réponse refusée : votre attachement reste inchangé."); refresh(); }, onError: (e) => setError(e instanceof Error ? e.message : "Traitement impossible.") });
  const messageFn = useServerFn(definirMessageAttachement); const [messageClient, setMessageClient] = useState<string | null>(null);
  const enregistrerMessage = useMutation({ mutationFn: (texte: string) => messageFn({ data: { id, message: texte } }), onSuccess: (r) => { setError(null); setMessageClient(null); setFeedback(r.message ? "Message enregistré : il s’ouvrira en fenêtre quand le donneur d’ordre consultera l’attachement." : "Message retiré : plus de fenêtre à l’ouverture."); refresh(); }, onError: (e) => setError(e instanceof Error ? e.message : "Enregistrement du message impossible.") });
  const statutFn = useServerFn(changerStatutAttachement);
  const statutM = useMutation({ mutationFn: (action: "annuler" | "reactiver") => statutFn({ data: { id, action } }), onSuccess: (r) => { setError(null); setFeedback(r.statut === "annule" ? "Attachement annulé : le client voit l’annulation sur son lien." : "Attachement réactivé."); refresh(); }, onError: (e) => setError(e instanceof Error ? e.message : "Changement de statut impossible.") });

  if (query.isLoading) return <ProShell><Loader2 className="animate-spin text-primary" /></ProShell>;
  if (!query.data || query.error) return <ProShell><p className="text-destructive">Attachement introuvable.</p></ProShell>;
  const { attachement: a, items, propositions, facture } = query.data as any;
  const enAttente = (propositions ?? []).find((p: any) => p.statut === "en_attente");
  const supplementAccorde = montantSupplement(enAttente);
  const texteMessage = messageClient ?? (a.message_client ?? "");
  const origin = typeof window === "undefined" ? "" : window.location.origin; const link = `${origin}/attachement/${a.public_token}`;
  const total = lines.reduce((sum, l) => sum + (Number(l.quantite) || 0) * (Number(l.prix) || 0), 0);
  const setDate = (value: string) => setForm((f: any) => ({ ...f, date_emission: value, date_echeance: addDays(value, delai) }));
  const setDelaiJours = (value: number) => { setDelai(value); setForm((f: any) => ({ ...f, date_echeance: addDays(f.date_emission, value) })); };
  const previewDoc = edit && form ? { ...a, ...form, total_ht: total, total_tva: form.autoliquidation ? 0 : total * 0.2, total_ttc: form.autoliquidation ? total : total * 1.2 } : a;
  const previewItems = edit ? lines.map((l) => ({ libelle: l.libelle, description: l.description, quantite: Number(l.quantite) || 0, prix_unitaire: Number(l.prix) || 0, tes: Boolean(l.tes) })) : items;
  const tesHt = totalTes(previewItems);
  const chantiers = new Map<string, string>();
  if (a.rendezvous_id) chantiers.set(a.rendezvous_id, a.objet || "Chantier de l’attachement");
  for (const item of items ?? []) {
    if (item.rendezvous_id && !chantiers.has(item.rendezvous_id)) {
      chantiers.set(item.rendezvous_id, item.description || item.libelle || "Chantier");
    }
  }

  return <ProShell><div className="print:hidden space-y-5">
    {a.demande_correction && <section className="rounded-xl border border-dashboard-orange/40 bg-dashboard-orange/10 p-4"><h2 className="font-bold">Correction demandée par le partenaire</h2><p className="mt-2 whitespace-pre-wrap text-sm">{a.demande_correction}</p>{a.correction_demandee_at && <p className="mt-2 text-xs text-muted-foreground">Reçue le {new Date(a.correction_demandee_at).toLocaleString('fr-FR')}</p>}</section>}
    <header className="flex flex-wrap items-center gap-3"><Link to="/attachements" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Attachements</Link><strong className="text-primary">{titreAttachement(a)}</strong><span className="rounded-full border border-border px-2 py-1 text-xs">{statutAttachement(a)}</span>
      <div className="ml-auto flex flex-wrap gap-2">
        {!a.attachement_initial_id && a.statut !== "annule" && <CreerAttachementTs id={id} numero={a.numero} chantiers={chantiers} catalogue={prixDuClient((bordereau.data ?? []) as any[], a.client_nom)} lignesInitiales={(items ?? []).filter((i: any) => i.tes)} disabled={edit} label="Créer un TS supplémentaire" />}
        {!a.facture_id && (edit && confirmFermer
          ? <span className="inline-flex flex-wrap items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-1.5 text-sm"><span>Fermer sans enregistrer ? Les modifications seront perdues.</span><Button size="sm" variant="outline" onClick={() => setConfirmFermer(false)}>Continuer la modification</Button><Button size="sm" variant="destructive" onClick={() => { setConfirmFermer(false); setEdit(false); }}>Fermer sans enregistrer</Button></span>
          : <Button variant={edit ? "secondary" : "outline"} onClick={() => (edit ? setConfirmFermer(true) : setEdit(true))}>{edit ? <><X /> Fermer la modification</> : <><Pencil /> Modifier</>}</Button>)}
        <Button variant="outline" onClick={() => window.print()}><Printer /> Imprimer / PDF</Button>
        {a.facture_id ? <Button asChild><Link to="/factures/$id" params={{ id: a.facture_id }}><CheckCircle2 /> Facture {facture?.numero ?? ""}</Link></Button> : <Button onClick={() => convert.mutate()} disabled={convert.isPending}><Receipt /> Convertir en facture</Button>}
        {!a.facture_id && (a.statut === "annule"
          ? <Button variant="outline" disabled={statutM.isPending} onClick={() => statutM.mutate("reactiver")}><RotateCcw /> Réactiver</Button>
          : <Button variant="outline" disabled={statutM.isPending} onClick={() => { if (window.confirm(`Annuler l’attachement ${a.numero} ? Le client verra l’annulation sur son lien.`)) statutM.mutate("annuler"); }}><Ban /> Annuler</Button>)}
        {!a.facture_id && <Button variant="destructive" disabled={remove.isPending} onClick={() => { if (window.confirm(`Supprimer définitivement l’attachement ${a.numero} ?`)) remove.mutate(); }}><Trash2 /> Supprimer</Button>}
      </div>
    </header>

    {a.attachement_initial_id && <section className="space-y-2"><h2 className="font-semibold text-primary">TS · Travaux supplémentaires séparés</h2><Button asChild variant="outline"><Link to="/attachements/$id" params={{ id: a.attachement_initial_id }}><ArrowLeft /> Attachement initial {a.attachement_initial_numero}</Link></Button></section>}
    {(query.data.supplements ?? []).length > 0 && <section className="space-y-2"><h2 className="text-sm font-semibold">Documents TS séparés</h2><div className="flex flex-wrap gap-2">{query.data.supplements.map((ts) => <Button key={ts.id} asChild variant="outline"><Link to="/attachements/$id" params={{ id: ts.id }}>{ts.numero} · {euro(Number(ts.total_ht))} HT · {statutAttachement(ts)}</Link></Button>)}</div></section>}

    <ReceptionChantiers chantiers={query.data.chantiers ?? []} items={items ?? []} libelles={chantiers} onDone={refresh} />

    {tesHt > 0 ? <section className="rounded-md border-2 border-amber-500/60 bg-amber-500/10 p-4">
      <strong className="text-amber-600 dark:text-amber-400">Travaux en supplément (TES) : {euro(tesHt)} HT</strong>
      <p className="text-sm text-muted-foreground">Ces lignes sont des écarts de chantier à faire valider par le donneur d’ordre avant facturation. Elles sont repérées « TES » sur le document et le lien client.</p>
    </section> : null}

    {enAttente ? <section className="rounded-md border-2 border-primary bg-primary/5 p-5 space-y-4">
      <h2 className="text-sm font-bold uppercase text-primary">{supplementAccorde > 0 ? `Supplément accordé par le client : +${euro(supplementAccorde)} HT` : "Valorisation proposée par le client"}</h2>
      <p className="text-sm">{supplementAccorde > 0 ? "Accordé par" : "Proposée par"} <strong>{enAttente.signataire_nom}</strong> le {new Date(enAttente.created_at).toLocaleString("fr-FR")}</p>
      {enAttente.commentaire ? <p className="whitespace-pre-line rounded-md border border-border bg-card p-3 text-sm">{enAttente.commentaire}</p> : null}
      <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-[10px] uppercase text-muted-foreground"><th className="p-2">Travaux</th><th className="p-2 text-right">Qté</th><th className="p-2 text-right">Prix HT proposé</th><th className="p-2 text-right">Total HT</th></tr></thead><tbody>
        {(Array.isArray(enAttente.lignes) ? enAttente.lignes : []).map((l: any, index: number) => <tr key={index} className="border-t border-border"><td className="p-2">{l.libelle}{l.description ? <div className="text-xs text-muted-foreground">{l.description}</div> : null}</td><td className="p-2 text-right">{Number(l.quantite)}</td><td className="p-2 text-right">{euro(Number(l.prix_unitaire))}</td><td className="p-2 text-right font-semibold">{euro(Number(l.quantite) * Number(l.prix_unitaire))}</td></tr>)}
      </tbody></table></div>
      <div className="grid gap-3 sm:grid-cols-3"><Stat label="Votre total HT" value={euro(Number(a.total_ht))} /><Stat label="Total proposé HT" value={euro(Number(enAttente.total_ht))} /><Stat label="Écart" value={`${Number(enAttente.total_ht) - Number(a.total_ht) >= 0 ? "+" : ""}${euro(Number(enAttente.total_ht) - Number(a.total_ht))}`} /></div>
      <div className="flex flex-wrap gap-2"><Button disabled={traiter.isPending} onClick={() => traiter.mutate({ proposition_id: enAttente.id, decision: "accepter" })}><CheckCircle2 /> {supplementAccorde > 0 ? "Valider et ajouter à l’attachement" : "Accepter sa valorisation"}</Button><Button variant="outline" disabled={traiter.isPending} onClick={() => traiter.mutate({ proposition_id: enAttente.id, decision: "refuser" })}><X /> Refuser</Button></div>
    </section> : null}


    {edit && form ? <section className="rounded-md border border-primary/40 bg-card p-5 space-y-5">
      <h2 className="text-sm font-bold uppercase text-primary">Modification en direct</h2>
      {/ensio/i.test(form.client_nom) && <Button variant="outline" disabled={!donneurs.data} onClick={() => {
        const d = donneurs.data?.find((x) => /ensio/i.test(x.nom));
        if (!d) return;
        setForm((f: any) => ({ ...f, client_nom: d.raison_sociale || d.nom, client_email: d.charge_affaires_email || "", client_telephone: d.charge_affaires_telephone || "", client_adresse: d.adresse || "", client_cp_ville: d.cp_ville || "" }));
      }}><RotateCcw /> Reprendre les coordonnées ENSIO</Button>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Société destinataire *" value={form.client_nom} onChange={(v) => setForm({ ...form, client_nom: v })} />
        <Field label="E-mail du chargé d’affaires" type="email" value={form.client_email} onChange={(v) => setForm({ ...form, client_email: v })} />
        <Field label="Téléphone" value={form.client_telephone} onChange={(v) => setForm({ ...form, client_telephone: v })} />
        <Field label="Adresse" value={form.client_adresse} onChange={(v) => setForm({ ...form, client_adresse: v })} />
        <Field label="Code postal / ville" value={form.client_cp_ville} onChange={(v) => setForm({ ...form, client_cp_ville: v })} />
        <Field label="Numéro de ticket *" value={form.numero_ticket} onChange={(v) => setForm({ ...form, numero_ticket: v })} />
        <Field label="Numéro d’affaire" value={form.numero_affaire} onChange={(v) => setForm({ ...form, numero_affaire: v })} />
        <Field label="Bon de commande" value={form.bon_commande} onChange={(v) => setForm({ ...form, bon_commande: v })} />
        <Field label="Objet" value={form.objet} onChange={(v) => setForm({ ...form, objet: v })} />
        <Field label="Date de l’attachement" type="date" value={form.date_emission} onChange={setDate} />
        <label className="text-xs text-muted-foreground">Délai de paiement (jours)<Input className="mt-1.5" type="number" min="0" max="365" value={String(delai)} onChange={(e) => setDelaiJours(Number(e.target.value) || 0)} /></label>
        <Field label="Échéance (calculée)" type="date" value={form.date_echeance} onChange={(v) => { setForm({ ...form, date_echeance: v }); setDelai(diffDays(form.date_emission, v)); }} />
      </div>
      <div className="flex flex-wrap gap-5">
        {cleBordereau(form.client_nom) === "icr" ? <p className="text-sm font-semibold text-primary">ICR : TVA à 20 %</p> : <Check label="Autoliquidation de TVA" checked={form.autoliquidation} onChange={(v) => setForm({ ...form, autoliquidation: v })} />}
        <Check label="Demander une validation en ligne" checked={form.validation_requise} onChange={(v) => setForm({ ...form, validation_requise: v })} />
        <Check label="Autoriser le client à proposer une valorisation" checked={form.proposition_autorisee !== false} onChange={(v) => setForm({ ...form, proposition_autorisee: v })} />
      </div>
      {cleBordereau(form?.client_nom ?? a.client_nom) === "icr" && <ChoixMarcheIcr value={marcheIcr} onChange={setMarcheIcr} />}
      <LignesAttachement lines={lines} setLines={setLines} chantiers={[...[...chantiers].map(([cid, nom]) => ({ id: cid, nom })), ...optionsChantiers((aRelier.data ?? []) as any[])]} catalogue={cleBordereau(form?.client_nom ?? a.client_nom) === "icr" ? prixIcrParMarche(prixDuClient((bordereau.data ?? []) as any[], form?.client_nom ?? a.client_nom), marcheIcr) : prixDuClient((bordereau.data ?? []) as any[], form?.client_nom ?? a.client_nom)} />
      <Textarea placeholder="Notes (facultatif)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      <div className="flex flex-wrap items-center justify-between gap-3"><strong>Total HT : {euro(total)}</strong><div className="flex flex-col items-end gap-1"><Button disabled={save.isPending || !form.client_nom.trim() || !form.numero_ticket.trim() || lines.some((l) => !l.libelle.trim() || Number(l.quantite) <= 0)} onClick={() => save.mutate()}>{save.isPending ? <Loader2 className="animate-spin" /> : <Save />} Enregistrer</Button>{(!form.client_nom.trim() || !form.numero_ticket.trim() || lines.some((l) => !l.libelle.trim() || Number(l.quantite) <= 0)) && <p className="text-xs text-destructive">Enregistrement bloqué : le ticket est obligatoire et chaque ligne doit avoir un nom de travaux et une quantité supérieure à 0.</p>}</div></div>
    </section> : <section className="grid gap-4 sm:grid-cols-3"><Stat label="Ticket obligatoire" value={a.numero_ticket} /><Stat label="Numéro d’affaire" value={a.numero_affaire || "Non renseigné"} /><Stat label="Bon de commande" value={a.bon_commande || "Non renseigné"} /></section>}

    {!a.facture_id && a.statut !== "annule" ? <section className="space-y-3 rounded-md border-2 border-amber-500/50 bg-card p-5">
      <h2 className="text-sm font-bold uppercase text-amber-600 dark:text-amber-400">Message au donneur d’ordre · fenêtre à l’ouverture</h2>
      <p className="text-sm text-muted-foreground">S’il est rempli, ce message s’ouvre en fenêtre dès que le donneur d’ordre consulte l’attachement. Il peut répondre par une note et un montant en supplément ; vous validez ensuite pour l’ajouter à l’attachement.</p>
      <Textarea aria-label="Message au donneur d’ordre" maxLength={MESSAGE_CLIENT_MAX} value={texteMessage} onChange={(e) => setMessageClient(e.target.value)} placeholder="Ex. Chantier plus long que prévu : tirage de câble difficile, 2 h de plus. Pouvez-vous revaloriser le temps passé ?" />
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={enregistrerMessage.isPending || texteMessage.trim() === (a.message_client ?? "").trim()} onClick={() => enregistrerMessage.mutate(texteMessage)}>{enregistrerMessage.isPending ? <Loader2 className="animate-spin" /> : <Save />} Enregistrer le message</Button>
        {a.message_client ? <Button variant="outline" disabled={enregistrerMessage.isPending} onClick={() => { if (window.confirm("Retirer ce message ? Le donneur d’ordre ne verra plus la fenêtre.")) enregistrerMessage.mutate(""); }}><Trash2 /> Retirer le message</Button> : null}
        <span className="text-xs text-muted-foreground">{a.message_client ? "Message actif sur le lien client" : "Aucun message : pas de fenêtre"}</span>
      </div>
    </section> : null}

    <section className="rounded-md border border-border bg-card p-5 space-y-3"><h2 className="text-sm font-bold uppercase text-primary">Envoyer sous IRVE Technologie</h2><p className="text-sm text-muted-foreground">Objet : IRVE Technologie — Attachement {titreAttachement(a)} — Ticket {a.numero_ticket}</p><Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message personnalisé (facultatif)" /><div className="flex flex-wrap items-center gap-3"><TelechargerAttachements ids={[id]} /><Button onClick={() => send.mutate()} disabled={!a.client_email || send.isPending}><Mail /> {a.sent_at ? "Renvoyer l’attachement" : "Envoyer l’attachement"}</Button><span className="text-xs text-muted-foreground">{a.validation_requise ? "Validation en ligne demandée" : "Consultation seule"}</span></div><div className="flex gap-2"><input readOnly value={link} className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-xs" /><Button variant="outline" onClick={() => { void navigator.clipboard?.writeText(link); setFeedback("Lien copié."); }}><Copy /> Copier</Button></div>{feedback && <p className="text-sm text-primary">{feedback}</p>}{error && <p className="text-sm text-destructive">{error}</p>}</section>
    <section className="grid gap-4 sm:grid-cols-4"><Stat label="Envoyé" value={a.sent_at ? new Date(a.sent_at).toLocaleString("fr-FR") : "—"} /><Stat label="Consulté" value={a.viewed_at ? new Date(a.viewed_at).toLocaleString("fr-FR") : "—"} /><Stat label="Accepté" value={a.accepted_at ? new Date(a.accepted_at).toLocaleString("fr-FR") : "—"} /><Stat label="Consultations" value={String(a.view_count)} /></section></div>
  <div className="mt-8 print:mt-0"><AttachementPrint doc={previewDoc} items={previewItems} /></div></ProShell>;
}
function Stat({ label, value }: { label: string; value: string }) { return <div className="rounded-md border border-border bg-card p-4"><div className="text-[10px] font-bold uppercase text-muted-foreground">{label}</div><div className="mt-1 font-semibold">{value}</div></div>; }
function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) { return <label className="text-xs text-muted-foreground">{label}<Input className="mt-1.5" type={type} value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4" />{label}</label>; }

type ChantierAtt = { id: string; client_nom: string; adresse: string | null; cp_ville: string | null; date_debut: string; termine_at: string | null; statut: string; receptionne_at: string | null };
/** Point client : vérifier les tarifs de chaque chantier de l'attachement puis tout réceptionner en une fois. */
function ReceptionChantiers({ chantiers, items, libelles, onDone }: { chantiers: ChantierAtt[]; items: any[]; libelles: Map<string, string>; onDone: () => void }) {
  const receptionner = useServerFn(receptionnerChantiers);
  const [coches, setCoches] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);
  const liste = [...chantiers].sort((x, y) => String(x.termine_at ?? x.date_debut).localeCompare(String(y.termine_at ?? y.date_debut)));
  if (!liste.length) return <section className="space-y-2"><h2 className="text-sm font-semibold">Réception des chantiers</h2><p className="text-sm text-muted-foreground">Aucun chantier du Planning n’est relié à cet attachement.</p></section>;
  const lignesDe = (rdv: string) => items.filter((i) => i.rendezvous_id === rdv);
  const montantDe = (rdv: string) => lignesDe(rdv).reduce((t, i) => t + Number(i.quantite ?? 0) * Number(i.prix_unitaire ?? 0), 0);
  const nonRecus = liste.filter((c) => !c.receptionne_at);
  const nbRecus = liste.length - nonRecus.length;
  const totalCoche = coches.reduce((t, id) => t + montantDe(id), 0);
  const appliquer = async (ids: string[], receptionne: boolean) => {
    if (!ids.length) return;
    if (!receptionne && !window.confirm(`Retirer la réception de ${ids.length} chantier(s) ?`)) return;
    setEnCours(true);
    try {
      const r = await receptionner({ data: { ids, receptionne } });
      toast.success(receptionne ? `${r.nb} chantier(s) réceptionné(s)` : `Réception retirée sur ${r.nb} chantier(s)`);
      if (r.sansCommande) toast.warning(`${r.sansCommande} chantier(s) sans commande reçue : pas réceptionné(s).`);
      setCoches([]);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Réception impossible, réessayez.");
    } finally {
      setEnCours(false);
    }
  };
  return <section className="space-y-3 rounded-md border-2 border-primary/40 bg-card p-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-bold text-primary">Réception des chantiers avec le client</h2>
      <span className="rounded-full border border-border px-2 py-0.5 text-xs">{nbRecus} / {liste.length} réceptionnés</span>
    </div>
    <p className="text-xs text-muted-foreground">Vérifiez les prix de chaque chantier, cochez ceux que le client valide, puis cliquez sur « Réceptionner ». Cela ne change ni l’attachement ni la facture.</p>
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/40 p-2">
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" disabled={!nonRecus.length} checked={nonRecus.length > 0 && nonRecus.every((c) => coches.includes(c.id))} onChange={(e) => setCoches(e.target.checked ? nonRecus.map((c) => c.id) : [])} /> Tout cocher ({nonRecus.length} à réceptionner)</label>
      <span className="ml-auto text-sm">Sélection : <strong>{euro(totalCoche)} HT</strong></span>
      <Button disabled={!coches.length || enCours} onClick={() => void appliquer(coches, true)}>{enCours ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Réceptionner ({coches.length})</Button>
    </div>
    <ul className="divide-y divide-border rounded-md border border-border">
      {liste.map((c) => {
        const recu = Boolean(c.receptionne_at);
        return <li key={c.id} className={`flex flex-wrap items-start gap-3 p-3 text-sm ${recu ? "bg-primary/5" : ""}`}>
          {recu ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : <input type="checkbox" aria-label={`Cocher ${c.client_nom}`} className="mt-0.5 h-5 w-5 shrink-0" checked={coches.includes(c.id)} onChange={(e) => setCoches((v) => e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id))} />}
          <div className="min-w-0 flex-1">
            <Link to="/planning" search={{ rdv: c.id }} className="font-semibold hover:underline">{c.client_nom || libelles.get(c.id) || "Chantier"}</Link>
            <span className="block text-xs text-muted-foreground">{[c.adresse, c.cp_ville].filter(Boolean).join(", ")} · {c.termine_at ? `terminé le ${new Date(c.termine_at).toLocaleDateString("fr-FR")}` : `prévu le ${new Date(c.date_debut).toLocaleDateString("fr-FR")}`}</span>
            <ul className="mt-1 space-y-0.5 text-xs">
              {lignesDe(c.id).map((l, i) => <li key={i} className="flex gap-2"><span className="min-w-0 flex-1 break-words">{l.libelle}{l.tes ? " (TES)" : ""}</span><span className="whitespace-nowrap font-mono text-muted-foreground">{Number(l.quantite)} × {euro(Number(l.prix_unitaire))}</span></li>)}
            </ul>
          </div>
          <div className="flex flex-col items-end gap-1">
            <RetourTravauxAttachement id={c.id} nom={c.client_nom || "Chantier"} />
            <strong className="font-mono">{euro(montantDe(c.id))} HT</strong>
            {recu
              ? <button type="button" disabled={enCours} onClick={() => void appliquer([c.id], false)} className="text-xs text-muted-foreground underline-offset-2 hover:underline">Réceptionné le {new Date(c.receptionne_at!).toLocaleDateString("fr-FR")} · retirer la réception</button>
              : <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">À réceptionner</span>}
          </div>
        </li>;
      })}
    </ul>
  </section>;
}
