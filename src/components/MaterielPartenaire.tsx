import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, PackagePlus, Search, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScanCode, type ResultatScan } from "@/components/ScanCode";
import { actionMaterielPartenaire, stockMaterielPartenaire } from "@/lib/partenaires.functions";
import { STATUTS_MATERIEL, totauxMateriel, type BorneClient, type StatutMateriel } from "@/lib/materiel-client";

const ORDRE: StatutMateriel[] = ["en_stock", "remis", "pose", "retour"];
const jour = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : null);

/** Contractor's stock of client charging stations: reception by scan, hand-over to a technician, and a live view of what is installed. */
export function MaterielPartenaire({ token, session }: { token: string; session: string }) {
  const qc = useQueryClient();
  const lire = useServerFn(stockMaterielPartenaire), agir = useServerFn(actionMaterielPartenaire);
  const q = useQuery({ queryKey: ["stock-partenaire", token], queryFn: () => lire({ data: { token, session } }), refetchInterval: 30_000 });
  const [scan, setScan] = useState<"recevoir" | "remettre" | null>(null);
  const [modele, setModele] = useState(""), [technicien, setTechnicien] = useState("");
  const [texte, setTexte] = useState(""), [ouverts, setOuverts] = useState<Record<string, boolean>>({ en_stock: true });
  const [erreur, setErreur] = useState<string | null>(null), [enCours, setEnCours] = useState<string | null>(null);

  const bornes = q.data?.bornes ?? [], techniciens = q.data?.techniciens ?? [];
  const totaux = totauxMateriel(bornes);
  const cherche = texte.trim().toUpperCase();
  const visibles = cherche ? bornes.filter((b) => [b.numero_serie, b.designation, b.technicien_nom, b.chantier].some((v) => v?.toUpperCase().includes(cherche))) : bornes;
  const rafraichir = () => qc.invalidateQueries({ queryKey: ["stock-partenaire", token] });

  const scanner = async (code: string): Promise<ResultatScan> => {
    const r = await agir({ data: { token, session, action: scan === "remettre" ? "remettre" : "recevoir", code, designation: modele || null, technicien_id: scan === "remettre" ? technicien : null } });
    void rafraichir();
    const nom = techniciens.find((t) => t.id === technicien)?.nom;
    return { ok: true, message: `${r.numero_serie} — ${scan === "remettre" ? `remise à ${nom ?? "le technicien"}` : "ajoutée au stock"}${r.info ? ` · ${r.info}` : ""}` };
  };
  const action = async (b: BorneClient, a: "reprendre" | "retour" | "supprimer") => {
    if (a === "supprimer" && !window.confirm(`Retirer la borne ${b.numero_serie} de la liste ?`)) return;
    setErreur(null); setEnCours(b.id);
    try { await agir({ data: { token, session, action: a, code: b.numero_serie } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Action impossible."); }
    finally { setEnCours(null); }
  };

  return (
    <section className="space-y-4">
      <div className="rounded-2xl bg-linear-to-br from-sky-600 to-indigo-700 p-5 text-white shadow-sm">
        <p className="text-sm font-semibold opacity-90">Matériel client</p>
        <h2 className="mt-1 text-2xl font-bold">Stock de bornes</h2>
        <p className="mt-1 text-sm opacity-90">Scannez chaque borne à son arrivée, puis quand vous la confiez. Le technicien la scanne à la pose : elle sort du stock toute seule.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={() => setScan("recevoir")} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-base font-bold text-indigo-800 shadow-sm"><PackagePlus className="size-5" />Réceptionner des bornes</button>
          <button type="button" onClick={() => setScan("remettre")} disabled={!totaux.en_stock && !totaux.remis} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-base font-bold text-black shadow-sm disabled:opacity-50"><UserCheck className="size-5" />Remettre à un technicien</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ORDRE.map((s) => <button key={s} type="button" onClick={() => setOuverts((o) => ({ ...o, [s]: true }))} className={`rounded-xl border p-3 text-left ${STATUTS_MATERIEL[s].carte}`}>
          <span className="block text-3xl font-bold leading-none">{totaux[s]}</span>
          <span className="mt-1 block text-sm font-semibold">{STATUTS_MATERIEL[s].titre}</span>
        </button>)}
      </div>

      <label className="relative block"><span className="sr-only">Rechercher une borne</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Numéro de série, technicien ou client" className="w-full rounded-xl border border-border bg-card py-3 pl-9 pr-3 text-base" /></label>
      {erreur && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">{erreur}</p>}
      {q.isLoading && <p className="text-sm text-muted-foreground">Chargement du stock…</p>}
      {q.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">Lecture du stock impossible. Actualisez la page.</p>}
      {q.data && !bornes.length && <p className="rounded-xl border border-dashed border-border bg-card p-5 text-center text-sm text-muted-foreground">Aucune borne enregistrée. Appuyez sur « Réceptionner des bornes » et scannez l'étiquette de la première.</p>}

      {ORDRE.map((s) => {
        const liste = visibles.filter((b) => b.statut === s);
        if (!liste.length) return null;
        const ouvert = !!cherche || !!ouverts[s];
        return <div key={s} className="overflow-hidden rounded-xl border border-border bg-card">
          <button type="button" aria-expanded={ouvert} onClick={() => setOuverts((o) => ({ ...o, [s]: !ouvert }))} className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 p-3 text-left">
            <span className={`size-3 rounded-full ${STATUTS_MATERIEL[s].point}`} /><span className="truncate font-bold">{STATUTS_MATERIEL[s].titre}</span>
            <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${STATUTS_MATERIEL[s].pastille}`}>{liste.length}</span><ChevronDown className={`size-4 transition ${ouvert ? "rotate-180" : ""}`} />
          </button>
          {ouvert && <ul className="divide-y divide-border border-t border-border">
            {liste.map((b) => <li key={b.id} className="space-y-2 p-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-base font-bold">{b.numero_serie}</p>
                <p className="text-sm text-muted-foreground">{[b.designation, s === "en_stock" && b.recu_at ? `reçue le ${jour(b.recu_at)}` : null, s === "remis" ? `chez ${b.technicien_nom ?? "technicien"}${b.remis_at ? ` depuis le ${jour(b.remis_at)}` : ""}` : null, s === "pose" ? `posée${b.pose_at ? ` le ${jour(b.pose_at)}` : ""}${b.chantier ? ` · ${b.chantier}` : ""}${b.technicien_nom ? ` · par ${b.technicien_nom}` : ""}` : null].filter(Boolean).join(" · ")}</p>
                {b.note && <p className="text-xs font-semibold text-amber-700">{b.note}</p>}
              </div>
              {s !== "pose" && <div className="flex flex-wrap gap-2">
                {s !== "en_stock" && <Button size="sm" variant="outline" disabled={enCours === b.id} onClick={() => void action(b, "reprendre")}>Remettre en stock</Button>}
                {s !== "retour" && <Button size="sm" variant="outline" disabled={enCours === b.id} onClick={() => void action(b, "retour")}>Retour / défectueuse</Button>}
                {s === "en_stock" && <Button size="sm" variant="ghost" className="text-red-700" disabled={enCours === b.id} onClick={() => void action(b, "supprimer")}>Retirer (erreur de scan)</Button>}
              </div>}
            </li>)}
          </ul>}
        </div>;
      })}

      {scan === "recevoir" && <ScanCode titre="Réceptionner des bornes" aide="Visez le QR code ou le code-barres du numéro de série. Chaque borne lue entre en stock ; continuez avec la suivante." onCode={scanner} onClose={() => setScan(null)}
        entete={<label className="text-sm font-semibold">Modèle (facultatif, pour toutes les bornes scannées)<input value={modele} onChange={(e) => setModele(e.target.value)} maxLength={120} placeholder="Ex. Qobox mini T2S" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base" /></label>} />}
      {scan === "remettre" && <ScanCode titre="Remettre à un technicien" aide="Choisissez le technicien, puis scannez chaque borne que vous lui confiez." pret={!!technicien} onCode={scanner} onClose={() => setScan(null)}
        entete={<label className="text-sm font-semibold">Technicien qui reçoit les bornes<select value={technicien} onChange={(e) => setTechnicien(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base"><option value="">Choisir…</option>{techniciens.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>} />}
    </section>
  );
}
