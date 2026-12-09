import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, PackagePlus, Plus, Search, Tags, Trash2, UserCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScanCode, type ResultatScan } from "@/components/ScanCode";
import { actionMaterielPartenaire, operateurMaterielPartenaire, stockMaterielPartenaire } from "@/lib/partenaires.functions";
import { STATUTS_MATERIEL, operateursDuStock, totauxMateriel, type BorneClient, type StatutMateriel } from "@/lib/materiel-client";

const ORDRE: StatutMateriel[] = ["en_stock", "remis", "pose", "retour"];
const jour = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }) : null);

/** Contractor's stock of client charging stations: reception by scan, hand-over to a technician, and a live view of what is installed. */
export function MaterielPartenaire({ token, session }: { token: string; session: string }) {
  const qc = useQueryClient();
  const lire = useServerFn(stockMaterielPartenaire), agir = useServerFn(actionMaterielPartenaire), gererOp = useServerFn(operateurMaterielPartenaire);
  const [creation, setCreation] = useState(false), [nomOp, setNomOp] = useState(""), [debutOp, setDebutOp] = useState("");
  const q = useQuery({ queryKey: ["stock-partenaire", token], queryFn: () => lire({ data: { token, session } }), refetchInterval: 30_000 });
  const [scan, setScan] = useState<"recevoir" | "remettre" | null>(null);
  const [technicien, setTechnicien] = useState("");
  // "" = reconnaissance automatique ; "+" = nouvel opérateur à nommer ; sinon l'opérateur choisi.
  const [operateur, setOperateur] = useState(""), [nouvelOperateur, setNouvelOperateur] = useState(""), [filtre, setFiltre] = useState<string | null | undefined>(undefined);
  const [texte, setTexte] = useState(""), [ouverts, setOuverts] = useState<Record<string, boolean>>({ en_stock: true });
  const [erreur, setErreur] = useState<string | null>(null), [enCours, setEnCours] = useState<string | null>(null);

  const bornes = q.data?.bornes ?? [], techniciens = q.data?.techniciens ?? [];
  const totaux = totauxMateriel(bornes);
  const cherche = texte.trim().toUpperCase();
  const declares = q.data?.operateurs ?? [];
  const operateurs = operateursDuStock(bornes, declares.map((d) => d.nom)), nomsOperateurs = operateurs.flatMap((o) => (o.nom ? [o.nom] : []));
  const duFiltre = filtre === undefined ? bornes : bornes.filter((b) => b.operateur === filtre);
  const visibles = cherche ? duFiltre.filter((b) => [b.numero_serie, b.designation, b.operateur, b.technicien_nom, b.chantier].some((v) => v?.toUpperCase().includes(cherche))) : duFiltre;
  const operateurChoisi = operateur === "+" ? nouvelOperateur.trim() : operateur;
  const rafraichir = () => qc.invalidateQueries({ queryKey: ["stock-partenaire", token] });

  const scanner = async (code: string): Promise<ResultatScan> => {
    const r = await agir({ data: { token, session, action: scan === "remettre" ? "remettre" : "recevoir", code, operateur: scan === "recevoir" ? operateurChoisi || null : null, technicien_id: scan === "remettre" ? technicien : null } });
    void rafraichir();
    const nom = techniciens.find((t) => t.id === technicien)?.nom;
    return { ok: true, message: `${r.numero_serie} — ${scan === "remettre" ? `remise à ${nom ?? "le technicien"}` : `ajoutée au stock, ${r.operateur ? `rangée dans ${r.operateur}` : "opérateur à préciser"}`}${r.info ? ` · ${r.info}` : ""}` };
  };
  const ranger = async (b: BorneClient, valeur: string) => {
    const nom = valeur === "+" ? window.prompt("Nom du nouvel opérateur (ex. Qovoltis, Bump)")?.trim() : valeur;
    if (nom === undefined || (valeur === "+" && !nom)) return;
    setErreur(null); setEnCours(b.id);
    try { await agir({ data: { token, session, action: "classer", code: b.numero_serie, operateur: nom || null } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Action impossible."); }
    finally { setEnCours(null); }
  };
  const operateurAction = async (a: "creer" | "supprimer", nom: string, prefixe?: string) => {
    setErreur(null);
    try { await gererOp({ data: { token, session, action: a, nom, prefixe: prefixe || null } }); await rafraichir(); if (a === "creer") { setNomOp(""); setDebutOp(""); setCreation(false); } }
    catch (e) { setErreur(e instanceof Error ? e.message : "Action impossible."); }
  };
  const action = async (b: BorneClient, a: "reprendre" | "retour" | "supprimer") => {
    if (a === "supprimer" && !window.confirm(`Supprimer définitivement la borne ${b.numero_serie} de la liste ? Cette action ne peut pas être annulée.`)) return;
    // Annuler la question n'enregistre rien ; le motif peut rester vide.
    const motif = a === "retour" ? window.prompt(`Borne ${b.numero_serie} défectueuse : quel est le problème ? (facultatif)`) : null;
    if (a === "retour" && motif === null) return;
    setErreur(null); setEnCours(b.id);
    try { await agir({ data: { token, session, action: a, code: b.numero_serie, motif: motif?.trim() || null } }); await rafraichir(); if (a === "retour") setOuverts((o) => ({ ...o, retour: true })); }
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

      <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-bold text-indigo-950"><Tags className="size-5 shrink-0" />Vos opérateurs</h3>
          <Button onClick={() => setCreation((c) => !c)} className="w-full sm:w-auto bg-indigo-700 font-bold text-white hover:bg-indigo-800"><Plus />Créer un opérateur</Button>
        </div>
        <p className="mt-1 text-sm text-indigo-950/80">Créez vos opérateurs (Qovoltis, Bump…) : chaque borne scannée se range ensuite toute seule chez le bon.</p>
        {creation && <form className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-white p-3" onSubmit={(e) => { e.preventDefault(); if (nomOp.trim()) void operateurAction("creer", nomOp.trim(), debutOp.trim()); }}>
          <label className="block text-sm font-semibold">Nom de l'opérateur<input value={nomOp} onChange={(e) => setNomOp(e.target.value)} maxLength={60} required placeholder="Ex. Qovoltis" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base" /></label>
          <label className="block text-sm font-semibold">Début de ses numéros de série (facultatif)<input value={debutOp} onChange={(e) => setDebutOp(e.target.value)} maxLength={20} autoCapitalize="characters" placeholder="Ex. QOP" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 font-mono text-base" /></label>
          <p className="text-xs text-muted-foreground">Avec ce début, la toute première borne scannée est déjà rangée. Sans lui, choisissez l'opérateur pour la première borne : les suivantes seront reconnues.</p>
          <Button type="submit" className="h-11 w-full font-bold" disabled={!nomOp.trim()}>Enregistrer l'opérateur</Button>
        </form>}
        {operateurs.length > 0 && <div role="group" aria-label="Filtrer par opérateur" className="mt-3 flex flex-wrap gap-2">
          <button type="button" aria-pressed={filtre === undefined} onClick={() => setFiltre(undefined)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${filtre === undefined ? "border-indigo-700 bg-indigo-700 text-white" : "border-border bg-card"}`}>Tous · {bornes.length}</button>
          {operateurs.map((o) => <span key={o.nom ?? "-"} className="inline-flex items-center">
            <button type="button" aria-pressed={filtre === o.nom} onClick={() => setFiltre(o.nom)} className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${filtre === o.nom ? "border-indigo-700 bg-indigo-700 text-white" : o.nom ? "border-indigo-200 bg-white text-indigo-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}>{o.nom ?? "Sans opérateur"} · {o.en_stock} en stock{o.total !== o.en_stock ? ` / ${o.total}` : ""}</button>
            {o.nom && o.total === 0 && <button type="button" aria-label={`Supprimer l'opérateur ${o.nom}`} onClick={() => { if (window.confirm(`Supprimer l’opérateur ${o.nom} ?`)) void operateurAction("supprimer", o.nom ?? ""); }} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-white"><X className="size-4" /></button>}
          </span>)}
        </div>}
      </div>

      <label className="relative block"><span className="sr-only">Rechercher une borne</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Numéro de série, opérateur, technicien ou client" className="w-full rounded-xl border border-border bg-card py-3 pl-9 pr-3 text-base" /></label>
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
                <p className="flex flex-wrap items-center gap-2"><span className="break-all font-mono text-base font-bold">{b.numero_serie}</span><span className={`rounded-full px-2 py-0.5 text-xs font-bold ${b.operateur ? "bg-indigo-100 text-indigo-900" : "bg-amber-100 text-amber-900"}`}>{b.operateur ?? "Sans opérateur"}</span></p>
                <p className="text-sm text-muted-foreground">{[b.designation, s === "en_stock" && b.recu_at ? `reçue le ${jour(b.recu_at)}` : null, s === "remis" ? `chez ${b.technicien_nom ?? "technicien"}${b.remis_at ? ` depuis le ${jour(b.remis_at)}` : ""}` : null, (s === "pose" || (s === "retour" && b.chantier)) ? `${s === "pose" ? "posée" : "chantier"}${s === "pose" && b.pose_at ? ` le ${jour(b.pose_at)}` : ""}${b.chantier ? ` · ${b.chantier}` : ""}${b.technicien_nom ? ` · par ${b.technicien_nom}` : ""}` : null].filter(Boolean).join(" · ")}</p>
                {b.note && <p className={`text-xs font-semibold ${s === "retour" ? "text-red-700" : "text-amber-700"}`}>{b.note}</p>}
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">Opérateur
                <select aria-label={`Opérateur de la borne ${b.numero_serie}`} value={b.operateur ?? ""} disabled={enCours === b.id} onChange={(e) => void ranger(b, e.target.value)} className="min-w-0 flex-1 rounded-lg border border-border bg-background p-2 text-sm text-foreground">
                  <option value="">Sans opérateur</option>{nomsOperateurs.map((n) => <option key={n} value={n}>{n}</option>)}<option value="+">+ Nouvel opérateur…</option>
                </select></label>
              <div className="flex flex-wrap gap-2">
                {s !== "en_stock" && s !== "pose" && <Button size="sm" variant="outline" disabled={enCours === b.id} onClick={() => void action(b, "reprendre")}>Remettre en stock</Button>}
                {s !== "retour" && <Button size="sm" variant="outline" disabled={enCours === b.id} className="border-red-300 text-red-700" onClick={() => void action(b, "retour")}>Déclarer défectueuse</Button>}
                {s === "en_stock" && <Button size="sm" variant="ghost" className="text-red-700" disabled={enCours === b.id} onClick={() => void action(b, "supprimer")}>Retirer (erreur de scan)</Button>}
                {s === "retour" && <Button size="sm" variant="ghost" className="text-red-700" disabled={enCours === b.id} onClick={() => void action(b, "supprimer")}><Trash2 />Supprimer</Button>}
              </div>
            </li>)}
          </ul>}
        </div>;
      })}

      {scan === "recevoir" && <ScanCode titre="Réceptionner des bornes" aide="Visez le QR code ou le code-barres du numéro de série. Chaque borne lue entre en stock ; continuez avec la suivante." onCode={scanner} onClose={() => setScan(null)}
        pret={operateur !== "+" || !!nouvelOperateur.trim()}
        attente="Écrivez d'abord le nom du nouvel opérateur."
        entete={<div className="space-y-2">
          <label className="block text-sm font-semibold">Opérateur des bornes scannées
            <select value={operateur} onChange={(e) => setOperateur(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base">
              <option value="">Reconnaissance automatique</option>{nomsOperateurs.map((n) => <option key={n} value={n}>{n}</option>)}<option value="+">+ Nouvel opérateur…</option>
            </select></label>
          {operateur === "+" && <label className="block text-sm font-semibold">Nom du nouvel opérateur<input value={nouvelOperateur} onChange={(e) => setNouvelOperateur(e.target.value)} maxLength={60} placeholder="Ex. Qovoltis, Bump" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base" /></label>}
          <p className="text-xs text-muted-foreground">{operateur === "" ? "Chaque borne se range seule chez l'opérateur dont les numéros de série commencent pareil. Pour un opérateur encore inconnu, choisissez-le ou créez-le ici pour la première borne." : "Toutes les bornes scannées maintenant iront chez cet opérateur, et les suivantes du même type seront reconnues toutes seules."}</p>
        </div>} />}
      {scan === "remettre" && <ScanCode titre="Remettre à un technicien" aide="Choisissez le technicien, puis scannez chaque borne que vous lui confiez." pret={!!technicien} onCode={scanner} onClose={() => setScan(null)}
        entete={<label className="text-sm font-semibold">Technicien qui reçoit les bornes<select value={technicien} onChange={(e) => setTechnicien(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base"><option value="">Choisir…</option>{techniciens.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>} />}
    </section>
  );
}
