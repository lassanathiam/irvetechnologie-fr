import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, HardHat, StickyNote, Trash2, Upload } from "lucide-react";
import { gererEquipePartenaire, lienDocumentPartenaire, supprimerPiecePartenaire, transmettreDocumentPartenaire } from "@/lib/partenaires.functions";
import { MISSION_BLUE_CONTROL } from "./DetailsMissionButton";
import { allegerPhoto } from "@/lib/fichier-chantier-local";
import { transmissionRecevable } from "@/lib/transmissions-partenaires";

const dataUrl = (f: File) => new Promise<string>((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error("Lecture du fichier impossible.")); r.readAsDataURL(f);
});

type Chantier = { id: string; client_nom: string; client_telephone?: string | null; client_email?: string | null; type?: string | null; date_debut: string; date_a_confirmer?: boolean | null; creneau_fin?: string | null; notes?: string | null; interne_partenaire?: boolean | null; termine_at?: string | null; statut: string };

/** Full chantier sheet on a contractor's card: client contact, time slot, technical sheets (open/add) and, for the contractor's own internal jobs, technician assignment. */
export function DossierChantierPartenaire({ d, fiches, equipe, token, session }: {
  d: Chantier; fiches: { id: string; nom: string; supprimable?: boolean }[]; token: string; session: string;
  equipe: { techniciens: { id: string; nom: string; actif: boolean }[]; affecte: string | null } | null;
}) {
  const qc = useQueryClient();
  const ouvrir = useServerFn(lienDocumentPartenaire), envoyer = useServerFn(transmettreDocumentPartenaire), agir = useServerFn(gererEquipePartenaire), retirer = useServerFn(supprimerPiecePartenaire);
  const [etat, setEtat] = useState(""), [erreur, setErreur] = useState("");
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
    // Onglet ouvert tout de suite (sinon bloqué sur téléphone), puis la fiche s'y affiche.
    const w = window.open("", "_blank");
    try { const url = await ouvrir({ data: { token, session, id, nature: "fiche", afficher: true } }); if (w) w.location.href = url; else window.location.assign(url); }
    catch (e) { w?.close(); setErreur(e instanceof Error ? e.message : "Ouverture impossible."); }
  }
  async function supprimer(f: { id: string; nom: string }) {
    if (!window.confirm(`Supprimer la fiche « ${f.nom} » du dossier ${d.client_nom} ? Cette action est définitive.`)) return;
    setErreur(""); setEtat("Suppression…");
    try { await retirer({ data: { token, session, nature: "fiche", id: f.id, confirmer: true } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Suppression impossible."); }
    finally { setEtat(""); }
  }
  async function affecter(technicien_id: string | null) {
    setErreur(""); setEtat("Affectation…");
    try { await agir({ data: { token, session, action: "affecter", rendezvous_id: d.id, technicien_id } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Affectation impossible."); }
    finally { setEtat(""); }
  }

  return (
    <div className="space-y-3 text-sm">
      {d.interne_partenaire && <p className="text-xs font-semibold text-primary">Chantier interne · votre équipe</p>}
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
        {fiches.length > 0 && <ul className="space-y-1">{fiches.map((f) => <li key={f.id} className="flex min-w-0 items-stretch gap-2"><button type="button" aria-label={`Afficher la fiche ${f.nom}`} onClick={() => void voir(f.id)} className={`inline-flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border px-3 py-2 text-left font-semibold ${MISSION_BLUE_CONTROL}`}><FileText className="size-4 shrink-0" /><span className="min-w-0 break-all">{f.nom}</span></button>{ouvert && f.supprimable && <button type="button" disabled={!!etat} aria-label={`Supprimer la fiche ${f.nom}`} onClick={() => void supprimer(f)} className="grid min-h-11 w-11 shrink-0 place-items-center rounded-lg border border-destructive/40 text-destructive hover:bg-destructive/10"><Trash2 className="size-4" /></button>}</li>)}</ul>}
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-primary/50 px-3 font-semibold text-primary"><Upload className="size-4" />Ajouter une fiche technique
          <input aria-label={`Ajouter une fiche technique à ${d.client_nom}`} type="file" multiple disabled={!!etat} accept=".pdf,.xlsx,.xls,.ods,.csv,.txt,.png,.jpg,.jpeg,.webp,image/*" className="sr-only" onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ""; if (fs.length) void ajouter(fs); }} />
        </label>
      </div>
      {etat && <p role="status" className="text-xs text-primary">{etat}</p>}
      {erreur && <p role="alert" className="text-xs font-semibold text-destructive">{erreur}</p>}
    </div>
  );
}
