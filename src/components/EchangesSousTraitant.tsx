import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Paperclip, Send } from "lucide-react";
import { echangesSousTraitant, echangesSousTraitantEquipe, envoyerEchangeSousTraitant, envoyerEchangeSousTraitantEquipe, fichierEchangeSousTraitant, fichierEchangeSousTraitantEquipe } from "@/lib/partenaires.functions";
import { FORMATS_ECHANGE, fichierEchangeRecevable, type SaisieEchange } from "@/lib/echanges-sous-traitant";

type Acces = { token: string; session: string } | { partenaire_id: string };
const champ = "w-full rounded-md border border-border bg-input px-3 py-2 text-sm";
const lire = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ko(new Error("Fichier illisible.")); r.readAsDataURL(f); });

export function EchangesSousTraitant({ acces }: { acces: Acces }) {
  const bureau = "partenaire_id" in acces;
  const chargerPartenaire = useServerFn(echangesSousTraitant);
  const chargerBureau = useServerFn(echangesSousTraitantEquipe);
  const envoyerPartenaire = useServerFn(envoyerEchangeSousTraitant);
  const envoyerBureau = useServerFn(envoyerEchangeSousTraitantEquipe);
  const fichierPartenaire = useServerFn(fichierEchangeSousTraitant);
  const fichierBureau = useServerFn(fichierEchangeSousTraitantEquipe);
  const qc = useQueryClient();
  const cle = ["echanges-sous-traitant", bureau ? acces.partenaire_id : acces.token];
  const q = useQuery({ queryKey: cle, queryFn: () => "partenaire_id" in acces ? chargerBureau({ data: acces }) : chargerPartenaire({ data: acces }) });
  const [fil, setFil] = useState<string | null>(null);
  const [sujet, setSujet] = useState("");
  const [message, setMessage] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  const [erreur, setErreur] = useState("");
  const [version, setVersion] = useState(0);
  const [id, setId] = useState(() => crypto.randomUUID());
  const mutation = useMutation({
    mutationFn: async (data: SaisieEchange) => "partenaire_id" in acces ? envoyerBureau({ data: { ...data, ...acces } }) : envoyerPartenaire({ data: { ...data, ...acces } }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: cle }); setMessage(""); setFichier(null); setVersion((n) => n + 1); setId(crypto.randomUUID()); setErreur(""); },
    onError: (e) => setErreur(e instanceof Error ? e.message : "Envoi impossible."),
  });
  const lignes = q.data ?? [];
  const sujets = lignes.filter((m) => !m.fil_id).slice().reverse();
  const selection = sujets.find((s) => s.id === fil);
  const conversation = selection ? lignes.filter((m) => m.id === fil || m.fil_id === fil) : [];

  return <section className="space-y-3 rounded-lg border border-border bg-card p-3 text-sm" aria-label="Échanges privés">
    <h2 className="flex items-center gap-2 font-semibold"><MessageSquare className="h-4 w-4 text-primary" /> Échanges avec {bureau ? "le sous-traitant" : "le bureau"}</h2>
    <p className="text-xs text-muted-foreground">Ouvrez un sujet, envoyez un message ou joignez un fichier. Échanges privés, jamais visibles des donneurs d’ordre.</p>
    <button type="button" className="min-h-11 rounded-md border border-primary px-3 font-semibold text-primary" onClick={() => { setFil(null); setSujet(""); setMessage(""); setFichier(null); setVersion((n) => n + 1); setId(crypto.randomUUID()); }}>Nouveau sujet</button>
    {q.isPending && <p>Chargement des échanges…</p>}
    {q.isError && <p role="alert" className="text-destructive">Lecture impossible. <button type="button" onClick={() => void q.refetch()} className="underline">Réessayer</button></p>}
    {sujets.length > 0 && <ul className="space-y-1">{sujets.map((s) => <li key={s.id}><button type="button" aria-pressed={fil === s.id} className={`min-h-11 w-full rounded-md border px-3 py-2 text-left ${fil === s.id ? "border-primary bg-primary/10" : "border-border"}`} onClick={() => { setFil(s.id); setSujet(s.sujet); setMessage(""); setFichier(null); setVersion((n) => n + 1); setId(crypto.randomUUID()); }}><strong className="break-words">{s.sujet}</strong>{" "}<span className="ml-2 text-xs text-muted-foreground">{lignes.filter((m) => m.fil_id === s.id).length} réponse(s)</span></button></li>)}</ul>}
    {selection && <div className="space-y-2" aria-label="Conversation">{conversation.map((m) => <article key={m.id} className={`rounded-md border border-border p-3 ${m.auteur === "bureau" ? "bg-primary/5" : "bg-muted/30"}`}><p className="text-xs font-semibold">{m.auteur === "bureau" ? "Bureau IRVE" : "Sous-traitant"} · {new Date(m.created_at).toLocaleString("fr-FR")}</p><p className="mt-1 whitespace-pre-wrap break-words">{m.message}</p>{m.fichier_nom && <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-1 text-primary underline" onClick={async () => { try { const url = "partenaire_id" in acces ? await fichierBureau({ data: { ...acces, id: m.id } }) : await fichierPartenaire({ data: { ...acces, id: m.id } }); window.location.assign(url); } catch (e) { setErreur(e instanceof Error ? e.message : "Téléchargement impossible."); } }}><Paperclip className="h-4 w-4 shrink-0" /><span className="break-all">{m.fichier_nom}</span></button>}</article>)}</div>}
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setErreur("");
      if (!sujet.trim()) return setErreur("Indiquez le sujet.");
      if (!message.trim() && !fichier) return setErreur("Écrivez un message ou joignez un fichier.");
      if (fichier && !fichierEchangeRecevable(fichier.name, fichier.size)) return setErreur("Format non accepté ou fichier de plus de 8 Mo.");
      try { mutation.mutate({ id, fil_id: fil, sujet, message, fichier_nom: fichier?.name ?? null, data_url: fichier ? await lire(fichier) : null }); } catch { setErreur("Fichier illisible."); }
    }}>
      {!selection && <label className="block">Sujet<input className={champ} value={sujet} maxLength={160} required onChange={(e) => setSujet(e.target.value)} /></label>}
      <label className="block">{selection ? "Votre réponse" : "Message (facultatif avec un fichier)"}<textarea className={champ} rows={3} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} /></label>
      <label className="block">Fichier joint (facultatif)<input key={version} type="file" accept={FORMATS_ECHANGE.map((e) => `.${e}`).join(",")} className={champ} onChange={(e) => setFichier(e.target.files?.[0] ?? null)} /></label>
      <p className="text-xs text-muted-foreground">PDF, images, Word, Excel, texte, OpenDocument et ZIP · 8 Mo maximum par fichier. Aucun chantier requis.</p>
      {erreur && <p role="alert" className="text-destructive">{erreur}</p>}
      {mutation.isSuccess && !erreur && <p role="status" className="text-primary">Message envoyé.</p>}
      <button disabled={mutation.isPending || q.isError} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-60"><Send className="h-4 w-4" />{mutation.isPending ? "Envoi…" : selection ? "Envoyer la réponse" : "Envoyer le sujet"}</button>
    </form>
  </section>;
}