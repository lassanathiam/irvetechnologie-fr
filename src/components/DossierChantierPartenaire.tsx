import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, FileText, HardHat, Mail, Phone, StickyNote, Upload } from "lucide-react";
import { gererEquipePartenaire, lienDocumentPartenaire, transmettreDocumentPartenaire } from "@/lib/partenaires.functions";
import { allegerPhoto } from "@/lib/fichier-chantier-local";
import { transmissionRecevable } from "@/lib/transmissions-partenaires";

const TYPES: Record<string, string> = { installation: "Installation", maintenance: "Maintenance", sav: "SAV", visite: "Visite technique", controle: "Contrôle" };
const heure = (d: string) => new Date(d).toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" });
const dataUrl = (f: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error("Lecture du fichier impossible.")); r.readAsDataURL(f);
});

type Chantier = { id: string; client_nom: string; client_telephone?: string | null; client_email?: string | null; type?: string | null; date_debut: string; date_a_confirmer?: boolean | null; creneau_fin?: string | null; notes?: string | null; interne_partenaire?: boolean | null; termine_at?: string | null; statut: string };

/** Full chantier sheet on a contractor's card: client contact, time slot, technical sheets (open/add) and, for the contractor's own internal jobs, technician assignment. */
export function DossierChantierPartenaire({ d, fiches, equipe, token, session }: {
  d: Chantier; fiches: { id: string; nom: string }[]; token: string; session: string;
  equipe: { techniciens: { id: string; nom: string; actif: boolean }[]; affecte: string | null } | null;
}) {
  const qc = useQueryClient();
  const ouvrir = useServerFn(lienDocumentPartenaire), envoyer = useServerFn(transmettreDocumentPartenaire), agir = useServerFn(gererEquipePartenaire);
  const [etat, setEtat] = useState(""), [erreur, setErreur] = useState("");
  const tel = d.client_telephone?.trim(), mail = d.client_email?.trim();
  const fin = d.creneau_fin?.slice(0, 5);
  const actifs = equipe?.techniciens.filter((t) => t.actif) ?? [];
  const ouvert = !d.termine_at && !["termine", "realise", "annule"].includes(d.statut);
  const rafraichir = () => Promise.all(["documents-partenaire", "espace-partenaire", "equipe-partenaire"].map((k) => qc.invalidateQueries({ queryKey: [k, token] })));

  async function ajouter(files: File[]) {
    setErreur("");
    for (const f of files) {
      setEtat(`Envoi de ${f.name}…`);
      try {
        const fichier = await allegerPhoto(f);
        if (!transmissionRecevable("fiche", fichier.name, fichier.size, d.id)) throw new Error("format non accepté ou fichier de plus de 8 Mo.");
        await envoyer({ data: { token, session, id: crypto.randomUUID(), nature: "fiche", nom: fichier.name, data_url: await dataUrl(fichier), commentaire: "", rendezvous_id: d.id, mode_integration: "direct", interne: false } });
      } catch (e) { setErreur(`${f.name} : ${e instanceof Error ? e.message : "envoi impossible."}`); }
    }
    await rafraichir(); setEtat("");
  }
  async function voir(id: string) {
    setErreur("");
    try { window.location.assign(await ouvrir({ data: { token, session, id, nature: "fiche" } })); } catch (e) { setErreur(e instanceof Error ? e.message : "Ouverture impossible."); }
  }
  async function affecter(technicien_id: string | null) {
    setErreur(""); setEtat("Affectation…");
    try { await agir({ data: { token, session, action: "affecter", rendezvous_id: d.id, technicien_id } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Affectation impossible."); }
    finally { setEtat(""); }
  }

  return (
    <div className="mt-3 space-y-3 rounded-lg border border-sky-500/30 bg-sky-500/5 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className={`rounded-full px-2 py-0.5 ${d.interne_partenaire ? "bg-teal-500/15 text-teal-700 dark:text-teal-300" : "bg-primary/10 text-primary"}`}>{d.interne_partenaire ? "Chantier interne · votre équipe" : "Confié à IRVE Technologie"}</span>
        {d.type && <span className="rounded-full border border-border px-2 py-0.5">{TYPES[d.type] ?? d.type}</span>}
        {!d.date_a_confirmer && <span className="inline-flex items-center gap-1"><Clock className="size-3.5 text-primary" />{heure(d.date_debut)}{fin ? ` – ${fin}` : ""}</span>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {tel ? <a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"><Phone className="size-4 shrink-0" />Appeler le client · {tel}</a> : <span className="inline-flex min-h-11 items-center gap-2 text-muted-foreground"><Phone className="size-4 shrink-0" />Téléphone du client non renseigné</span>}
        {mail && <a href={`mailto:${mail}`} className="inline-flex min-h-11 min-w-0 items-center gap-2 break-all font-semibold text-primary"><Mail className="size-4 shrink-0" />{mail}</a>}
      </div>
      {d.interne_partenaire && d.notes?.trim() && <p className="flex gap-2 whitespace-pre-line break-words rounded-lg bg-amber-500/10 p-2 text-xs"><StickyNote className="size-4 shrink-0 text-amber-600" />{d.notes.trim()}</p>}

      {equipe && ouvert && (actifs.length === 0 && !equipe.affecte
        ? <Link to="/partenaire/$token" params={{ token }} search={{ rubrique: "equipe" }} className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"><HardHat className="size-4" />Inviter un technicien pour affecter ce chantier →</Link>
        : <label className="block text-xs font-semibold"><span className="inline-flex items-center gap-1.5"><HardHat className="size-3.5 text-teal-600" />Technicien affecté</span>
            <select aria-label={`Technicien affecté à ${d.client_nom}`} disabled={!!etat} value={equipe.affecte ?? ""} onChange={(e) => void affecter(e.target.value || null)} className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm">
              <option value="">À affecter</option>
              {actifs.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
              {equipe.affecte && !actifs.some((t) => t.id === equipe.affecte) && <option value={equipe.affecte}>{equipe.techniciens.find((t) => t.id === equipe.affecte)?.nom ?? "Technicien"} (accès retiré)</option>}
            </select>
          </label>)}

      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-bold"><FileText className="size-3.5 text-primary" />Fiches techniques · {fiches.length}</p>
        {fiches.length > 0 && <ul className="space-y-1">{fiches.map((f) => <li key={f.id}><button type="button" onClick={() => void voir(f.id)} className="inline-flex min-h-11 w-full min-w-0 items-center gap-2 rounded-lg border border-border bg-background px-3 text-left font-semibold text-primary"><FileText className="size-4 shrink-0" /><span className="min-w-0 truncate">{f.nom}</span></button></li>)}</ul>}
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-primary/50 px-3 font-semibold text-primary"><Upload className="size-4" />Ajouter une fiche technique
          <input aria-label={`Ajouter une fiche technique à ${d.client_nom}`} type="file" multiple disabled={!!etat} accept=".pdf,.xlsx,.xls,.ods,.csv,.txt,.png,.jpg,.jpeg,.webp,image/*" className="sr-only" onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; if (fs.length) void ajouter(fs); }} />
        </label>
      </div>
      {etat && <p role="status" className="text-xs text-primary">{etat}</p>}
      {erreur && <p role="alert" className="text-xs font-semibold text-destructive">{erreur}</p>}
    </div>
  );
}
