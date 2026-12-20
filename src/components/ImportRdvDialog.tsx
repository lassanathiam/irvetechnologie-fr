import { DonneurOrdreField } from "@/components/DonneurOrdreField";
import { useRef, useState } from "react";
import { DateAvecJour } from "@/components/DateAvecJour";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { analyserDocumentRdv, type RdvExtrait } from "@/lib/import-rdv.functions";
import { createRendezVous } from "@/lib/planning.functions";
import { Button } from "@/components/ui/button";
import { lireRdvSansIA } from "@/lib/import-chantier-local";
import { DONNEUR_ORDRE_DEFAUT, donneurOrdreImport } from "@/lib/donneur-defaut";
import { texteFichierSansIA } from "@/lib/fichier-chantier-local";
import { telephoneClient } from "@/lib/telephone-client";
import { estDoublon } from "@/lib/doublons-import";
import { dossierImportProtege, memeRepereClient, rapprochementPlanning, referenceDossier, type DossierImport, termineAujourdhui } from "@/lib/import-planning";
import { designationPassage, libellePassage, passagesDuChantier, racinePassage, type ChargePassage } from "@/lib/passages-chantier";
import { actualiserPlanningImport } from "@/lib/import-planning.functions";

const ETATS: Record<string, string> = { planifie: "planifié", confirme: "confirmé", en_cours: "en cours", en_pause: "en attente", termine: "terminé", realise: "réalisé" };
function etatChantier(d: DossierImport) {
  const etat = d.termine_at ? "terminé" : ETATS[d.statut ?? ""] ?? d.statut ?? "planifié";
  return ["facture", "paye"].includes(d.statut_facturation ?? "") ? `${etat} · facturé` : etat;
}

/** `charge` : qui paie le nouveau passage ; `aRepondre` : chantier déjà terminé ou facturé, la question doit être tranchée avant validation. */
type Ligne = RdvExtrait & { garder: boolean; nouveau?: boolean; charge?: ChargePassage; aRepondre?: boolean; dossierChoisi?: string | null; doublon?: string | null };

export function ImportRdvDialog({ partenaires, existants = [], onClose, onDone }: {
  partenaires: string[];
  existants?: DossierImport[];
  onClose: () => void;
  onDone: () => void;
}) {
  const creer = useServerFn(createRendezVous);
  const actualiser = useServerFn(actualiserPlanningImport);
  const analyserIA = useServerFn(analyserDocumentRdv);
  // Choix de l'utilisateur : la lecture IA n'est jamais déclenchée sans qu'il l'ait activée.
  const [avecIA, setAvecIA] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [partenaire, setPartenaire] = useState(DONNEUR_ORDRE_DEFAUT);
  const [texte, setTexte] = useState("");
  // Seules les répétitions du même import sont écartées ; les dossiers existants sont actualisables.
  const [ecartes, setEcartes] = useState<Ligne[]>([]);

  const onTexte = async () => {
    const t = texte.trim();
    if (t.length < 10) return setErreur("Collez d'abord le texte de la planification.");
    setErreur(null);
    setBusy("Lecture du texte…");
    try {
      const res = avecIA ? await analyserIA({ data: { texte: t.slice(0, 190_000) } }) : lireRdvSansIA(t.slice(0, 190_000));
      ajouter(res);
      setTexte("");
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Analyse impossible.");
    } finally {
      setBusy(null);
    }
  };

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    setErreur(null);
    const extraites: RdvExtrait[] = [];
    const echecs: string[] = [];
    try {
      for (const [i, f] of files.entries()) {
        setBusy(`Lecture ${i + 1}/${files.length} · ${f.name}…`);
        try {
      let res: RdvExtrait[];
      const nom = f.name.toLowerCase();
      if (avecIA && (f.type.startsWith("image/") || f.type === "application/pdf" || nom.endsWith(".pdf"))) {
        setBusy(`Lecture IA de « ${f.name} »…`);
        const data_url = await new Promise<string>((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => ko(new Error("Fichier illisible.")); r.readAsDataURL(f); });
        res = await analyserIA({ data: { data_url: data_url.replace(/^data:image\/jpg;/, "data:image/jpeg;"), filename: f.name } });
      } else {
        const texteLu = await texteFichierSansIA(f);
        if (!texteLu.trim()) throw new Error("Aucun texte lisible. Collez le texte ou ajoutez une intervention à compléter ; la lecture IA reste facultative.");
        res = avecIA ? await analyserIA({ data: { texte: texteLu.slice(0, 190_000) } }) : lireRdvSansIA(texteLu.slice(0, 190_000));
      }
          extraites.push(...res);
        } catch (e) {
          echecs.push(`${f.name} : ${e instanceof Error ? e.message : "Lecture impossible."}`);
        }
      }
      ajouter(extraites);
      if (extraites.length) toast.success(`${extraites.length} intervention(s) lue(s) dans ${files.length} fichier(s).`);
      if (echecs.length) setErreur(echecs.join("\n"));
    } finally {
      setBusy(null);
    }
  };

  // Le rapprochement inclut toutes les dates et les dossiers archivés.
  const lignesRef = useRef<Ligne[]>([]);
  lignesRef.current = lignes;
  const ajouter = (res: RdvExtrait[]) => {
    const avant = lignesRef.current;
    const nouvelles = res.map((r) => ({ ...r, client_telephone: telephoneClient(r.client_telephone), garder: true }) as Ligne);
    const suivantes = [...avant];
    const doublons: Ligne[] = [];
    for (const ligne of nouvelles) {
      const repetee = suivantes.some((p) => {
        const a = referenceDossier(p), b = referenceDossier(ligne);
        return (a && b && a === b && memeRepereClient(p, ligne)) || estDoublon(p, ligne);
      });
      if (repetee) doublons.push({ ...ligne, doublon: "Répétée dans cet import" });
      else {
        // Chantier existant : par défaut seule la date change ; type différent → intervention supplémentaire proposée.
        const match = rapprochementPlanning(ligne, existants, donneurOrdreImport(partenaire));
        suivantes.push({ ...ligne, garder: !termineAujourdhui(match.dossier), dossierChoisi: match.dossier?.id ?? null, nouveau: match.supplementaireConseille,
          // Chantier déjà terminé ou facturé : on ne devine pas, l'équipe dit s'il s'agit d'un nouveau passage et qui le paie.
          aRepondre: Boolean(match.dossier && dossierImportProtege(match.dossier) && !match.supplementaireConseille) });
      }
    }
    lignesRef.current = suivantes;
    setLignes(suivantes);
    if (doublons.length) {
      setEcartes((e) => [...e, ...doublons]);
      toast.info(`${doublons.length} ligne(s) répétée(s) dans cet import, écartée(s).`);
    }
  };

  const maj = (i: number, p: Partial<Ligne>) => setLignes((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const valider = async () => {
    const choisies = lignes.filter((l) => l.garder);
    const donneur = donneurOrdreImport(partenaire);
    const incompletes = choisies.filter((l) => !rapprochementPlanning(l, existants, donneur, l.nouveau, l.dossierChoisi).dossier && l.adresse.trim().length < 3);
    if (incompletes.length) return setErreur("Chaque intervention doit avoir une adresse.");
    const sansReponse = choisies.filter((l) => l.aRepondre && rapprochementPlanning(l, existants, donneur, false, l.dossierChoisi).dossier);
    if (sansReponse.length) return setErreur(`Chantier déjà terminé ou facturé : répondez à « Quel passage ? » pour ${sansReponse.map((l) => l.client_nom).join(", ")}.`);
    setErreur(null);
    let ok = 0;
    let modifies = 0;
    let nouveaux = 0;
    const reussies = new Set<Ligne>();
    // Un document importé vient d'un donneur d'ordre : à défaut ENSIO, sauf choix contraire de l'équipe.
    for (const [n, l] of choisies.entries()) {
      setBusy(`Enregistrement ${n + 1}/${choisies.length}…`);
      try {
        const match = rapprochementPlanning(l, existants, donneur, l.nouveau, l.dossierChoisi);
        const resultat = await actualiser({ data: { partenaire: donneur, attendu: match.dossier?.id ?? null, nouveau: l.nouveau ?? false, dossier_choisi: l.dossierChoisi ?? null, ligne: l } });
        if (resultat.action === "actualise") {
          modifies++;
          ok++;
          reussies.add(l);
          continue;
        }
        const date = l.date_debut ? new Date(l.date_debut) : new Date(Date.now() + 86_400_000);
        if (!l.date_debut) date.setHours(9, 0, 0, 0);
        const origine = l.nouveau ? rapprochementPlanning(l, existants, donneur, false, l.dossierChoisi).dossier : null;
        const charge: ChargePassage = l.charge ?? "a_facturer";
        const intitule = origine ? designationPassage(l.designation, passagesDuChantier(origine, existants).length + 1, charge) : l.designation;
        const notes = [origine ? `${charge === "a_notre_charge" ? "Réintervention à notre charge (non facturée)" : "Intervention supplémentaire à facturer"} · chantier d'origine du ${new Date(origine.date_debut).toLocaleDateString("fr-FR")}` : null, l.numero_dossier ? `N° dossier : ${l.numero_dossier}` : null, l.notes, l.date_debut ? null : "Date à confirmer (non indiquée sur la fiche)."]
          .filter(Boolean).join("\n");
        await creer({
          data: {
            titre: `${intitule || "Intervention"} — ${l.client_nom}`.slice(0, 160),
            type: l.type,
            statut: "planifie",
            client_nom: l.client_nom,
            reseau_client: l.reseau_client,
            client_telephone: telephoneClient(l.client_telephone),
            client_email: l.client_email,
            adresse: l.adresse,
            cp_ville: l.cp_ville,
            date_debut: date.toISOString(),
            creneau_fin: l.creneau_fin ?? null,
            duree_min: 120,
            notes: notes || null,
            origine: "sous_traitance",
            partenaire: donneur,
            designation: intitule,
            etiquettes: origine ? ["Importé", charge === "a_notre_charge" ? "Réintervention à notre charge" : "Intervention supplémentaire"] : ["Importé"],
            ...(origine ? { passage_origine_id: racinePassage(origine), passage_charge: charge } : {}),
          },
        });
        ok++;
        nouveaux++;
        reussies.add(l);
      } catch (e) {
        toast.error(`${l.client_nom} : ${e instanceof Error ? e.message : "erreur"}`);
      }
    }
    setBusy(null);
    setLignes((l) => l.filter((x) => !reussies.has(x)));
    if (ok) toast.success(`${modifies} chantier(s) existant(s) : date mise à jour · ${nouveaux} nouveau(x) chantier(s).`);
    onDone();
    if (ok === choisies.length) onClose();
  };

  const champ = "w-full bg-background border border-border rounded-sm px-2 py-1.5 text-sm";

  return (
    <div role="dialog" aria-modal="true" aria-label="Importer des rendez-vous" className="fixed inset-0 z-[2000] bg-background/80 backdrop-blur-sm flex items-start justify-center p-3 overflow-y-auto">
      <div className="bg-card border border-border rounded-lg w-full max-w-4xl p-5 my-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-lg font-bold">Importer des rendez-vous</h2>
            <div className="mt-2 inline-flex rounded-md border border-border p-0.5 text-xs" role="group" aria-label="Mode de lecture">
              <Button type="button" size="sm" variant={!avecIA ? "default" : "ghost"} disabled={!!busy} aria-pressed={!avecIA} onClick={() => setAvecIA(false)}>Lecture normale · gratuite</Button>
              <Button type="button" size="sm" variant={avecIA ? "default" : "ghost"} disabled={!!busy} aria-pressed={avecIA} onClick={() => setAvecIA(true)}>Lecture IA · utilise des crédits</Button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">{avecIA ? "Lecture IA choisie · utilise des crédits." : "Lecture gratuite · aucun crédit IA utilisé."}</p>
          </div>
          <Button type="button" onClick={onClose} aria-label="Fermer" className="p-1 hover:text-primary"><X className="h-5 w-5" /></Button>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          <label className="border-2 border-dashed border-border rounded-lg p-4 flex items-center justify-center gap-2 cursor-pointer hover:border-primary text-sm">
            <FileUp className="h-5 w-5 text-primary" /> Choisir les fichiers du planning
            <input
              type="file"
              multiple
              className="hidden"
              accept="image/*,application/pdf,.pdf,.xlsx,.xls,.csv,.ods,.txt,.md"
              disabled={!!busy}
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                await onFiles(files);
              }}
            />
          </label>
          <label className="text-sm">
            <span className="text-xs text-muted-foreground">Partenaire donneur d'ordre</span>
            <DonneurOrdreField value={partenaire} onChange={setPartenaire} className={champ} />
          </label>
        </div>

        <div className="mb-4">
          <label className="text-xs text-muted-foreground" htmlFor="import-texte">Ou collez directement le texte de la planification (mail, message, tableau copié…)</label>
          <textarea
            id="import-texte"
            className={`${champ} mt-1`}
            rows={4}
            value={texte}
            disabled={!!busy}
            onChange={(e) => setTexte(e.target.value)}
            placeholder={"Ex. : Lundi 27 octobre 9h — Mme Dupont, 12 rue des Lilas, 44100 Nantes — installation borne BUMP…"}
          />
          <div className="flex flex-wrap justify-end gap-2 mt-2">
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => setLignes((l) => [...l, { ...lireRdvSansIA("Client : Client à préciser")[0], client_nom: "Client à préciser", adresse: "", reseau_client: null, client_telephone: null, client_email: null, cp_ville: null, date_debut: null, creneau_fin: null, type: "installation", designation: null, numero_dossier: null, notes: null, garder: true }])}>Ajouter à compléter</Button>
            <Button type="button" onClick={onTexte} disabled={!!busy || texte.trim().length < 10}
              className="hero-grad text-primary-foreground text-mono text-xs font-bold rounded-sm px-4 py-2 disabled:opacity-50">
              {avecIA ? "Lire avec l'IA" : "Lire sans IA"}
            </Button>
          </div>
        </div>


        {busy && <p className="text-sm text-primary flex items-center gap-2 mb-3"><Loader2 className="h-4 w-4 animate-spin" /> {busy}</p>}
        {erreur && <p role="alert" className="text-sm text-destructive mb-3 whitespace-pre-line">{erreur}</p>}
        {lignes.length > 0 && <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <strong className="text-sm">{lignes.length} intervention(s) · {lignes.filter((l) => l.garder).length} sélectionnée(s)</strong>
          <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => setLignes((rows) => rows.map((l) => ({ ...l, garder: !rows.every((r) => r.garder) })))}>{lignes.every((l) => l.garder) ? "Tout désélectionner" : "Tout sélectionner"}</Button>
        </div>}

        {ecartes.length > 0 && (
          <details className="mb-3 rounded-md border border-border bg-muted/40 p-2 text-xs">
            <summary className="cursor-pointer font-semibold">{ecartes.length} ligne(s) répétée(s) écartée(s)</summary>
            <ul className="mt-2 space-y-1">
              {ecartes.map((e, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2">
                  <span><span className="font-semibold">{e.client_nom}</span>{e.adresse ? ` · ${e.adresse}` : ""} — {e.doublon}</span>
                  <Button type="button" variant="outline" size="sm" disabled={!!busy} onClick={() => {
                    setLignes((l) => [...l, { ...e, garder: true, nouveau: true }]);
                    setEcartes((l) => l.filter((_, j) => j !== i));
                  }}>Importer quand même · nouvelle intervention</Button>
                </li>
              ))}
            </ul>
          </details>
        )}

        <fieldset disabled={!!busy} className="space-y-3 min-w-0">
          {lignes.map((l, i) => {
            const match = rapprochementPlanning(l, existants, donneurOrdreImport(partenaire), false, l.dossierChoisi);
            const existant = match.dossier;
            return (
            <div key={i} className={`border rounded-lg p-3 ${l.garder ? "border-border" : "border-border opacity-50"}`}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <label className="text-sm font-semibold flex flex-wrap items-center gap-2 min-w-0">
                  <input type="checkbox" checked={l.garder} onChange={(e) => maj(i, { garder: e.target.checked })} />
                  Intervention {i + 1}{l.numero_dossier ? ` · ${l.numero_dossier}` : ""}
                  <span className="text-[11px] font-bold text-primary">{!existant ? "Nouveau chantier" : l.aRepondre ? "Chantier existant · à préciser" : !l.nouveau ? "Chantier existant · nouvelle date" : l.charge === "a_notre_charge" ? "Réintervention à notre charge · non facturée" : "Nouveau passage · à facturer"}</span>
                </label>
                <Button type="button" onClick={() => setLignes((x) => x.filter((_, j) => j !== i))} aria-label="Retirer" className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
              </div>
              {!existant && match.adresseIdentique.length > 0 && <div role="alert" className="mb-3 rounded-md border border-amber-500/60 bg-amber-500/10 p-2 text-sm">
                <p className="font-semibold text-amber-700 dark:text-amber-400">Attention : un dossier existe déjà à cette adresse. Vérifiez avant de créer un doublon.</p>
                <ul className="mt-2 space-y-2">{match.adresseIdentique.map((d) => <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="min-w-0 break-words"><strong>{d.client_nom}</strong> · {d.adresse} · {new Date(d.date_debut).toLocaleDateString("fr-FR")} · {etatChantier(d)}</span>
                  <Button type="button" size="sm" variant="outline" onClick={() => maj(i, { dossierChoisi: d.id, nouveau: false, aRepondre: dossierImportProtege(d), garder: true })}>C'est ce dossier</Button>
                </li>)}</ul>
                <p className="mt-2 text-[11px] text-muted-foreground">Sans choix de votre part, un nouveau chantier séparé est créé.</p>
              </div>}
              {existant && <div className="mb-3 rounded-md border border-primary/40 bg-primary/5 p-2 text-sm">
                <p>Chantier existant : <strong>{existant.client_nom}</strong> · {new Date(existant.date_debut).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })} · {etatChantier(existant)}</p>
                {match.correspondances.length > 1 && <label className="mt-2 block text-xs">
                  {match.correspondances.length} chantiers trouvés pour ce client · chantier concerné
                  <select aria-label={`Chantier concerné pour ${l.client_nom}`} className={`${champ} mt-1`} value={existant.id} onChange={(e) => maj(i, { dossierChoisi: e.target.value })}>
                    {match.correspondances.map((d) => <option key={d.id} value={d.id}>{new Date(d.date_debut).toLocaleDateString("fr-FR")} · {d.adresse} · {d.type ?? "Intervention"} · {etatChantier(d)}</option>)}
                  </select>
                </label>}
                {termineAujourdhui(existant) && <p className="mt-2 font-semibold text-amber-600 dark:text-amber-400">Terminé aujourd'hui : cette ligne n'est pas reprise, le chantier reste terminé. Cochez-la seulement s'il faut y retourner.</p>}
                {(() => { const n = passagesDuChantier(existant, existants).length; return (<>
                <p className={`mt-2 font-semibold ${l.aRepondre ? "text-amber-600 dark:text-amber-400" : ""}`}>Quel passage ? <span className="font-normal text-muted-foreground">· ce chantier compte déjà {n} passage{n > 1 ? "s" : ""}{l.aRepondre ? " et il est terminé ou facturé : choisissez" : ""}</span></p>
                <div className="mt-1 grid gap-2 sm:grid-cols-3" role="group" aria-label={`Passage pour ${l.client_nom}`}>
                  <Button type="button" size="sm" className="h-auto min-h-9 whitespace-normal" variant={!l.aRepondre && !l.nouveau ? "default" : "outline"} aria-pressed={!l.aRepondre && !l.nouveau} onClick={() => maj(i, { nouveau: false, aRepondre: false, garder: true })}>Même passage · seule la date change</Button>
                  <Button type="button" size="sm" className="h-auto min-h-9 whitespace-normal" variant={!l.aRepondre && l.nouveau && l.charge !== "a_notre_charge" ? "default" : "outline"} aria-pressed={!l.aRepondre && !!l.nouveau && l.charge !== "a_notre_charge"} onClick={() => maj(i, { nouveau: true, charge: "a_facturer", aRepondre: false, garder: true })}>{libellePassage(n + 1)} à facturer · le problème ne vient pas de nous</Button>
                  <Button type="button" size="sm" className="h-auto min-h-9 whitespace-normal" variant={!l.aRepondre && l.nouveau && l.charge === "a_notre_charge" ? "default" : "outline"} aria-pressed={!l.aRepondre && !!l.nouveau && l.charge === "a_notre_charge"} onClick={() => maj(i, { nouveau: true, charge: "a_notre_charge", aRepondre: false, garder: true })}>Réintervention à notre charge · non facturée</Button>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{l.aRepondre ? "Rien n'est enregistré pour ce chantier tant que vous n'avez pas choisi." : !l.nouveau ? "Seule la date change ; un chantier terminé est rouvert à cette date. Photos, PV et facturation restent intacts." : l.charge === "a_notre_charge" ? "L'ancien chantier reste intact ; la reprise est suivie à part et ne sera jamais proposée à la facturation." : "L'ancien chantier reste intact ; un nouveau passage relié est créé et proposé à la facturation."}</p>
                </>); })()}
              </div>}
              <div className="grid sm:grid-cols-3 gap-2">
                <label className="sm:col-span-3 text-xs">N° dossier / ticket<input aria-label="N° dossier / ticket" className={`${champ} mt-1`} value={l.numero_dossier ?? ""} onChange={(e) => maj(i, { numero_dossier: e.target.value || null })} /></label>
                <label className="sm:col-span-3 text-sm font-semibold text-primary">Client (BUMP, 50FIVE, AMARA, DKV…)
                  <input aria-label="Client (BUMP, 50FIVE, AMARA, DKV…)" className={`${champ} mt-1`} value={l.reseau_client ?? ""} onChange={(e) => maj(i, { reseau_client: e.target.value || null })} placeholder="Nom figurant sur la planification" />
                </label>
                <input aria-label="Nom du client" className={champ} value={l.client_nom} onChange={(e) => maj(i, { client_nom: e.target.value })} placeholder="Client" />
                <input aria-label="Téléphone" className={champ} value={l.client_telephone ?? ""} onChange={(e) => maj(i, { client_telephone: e.target.value || null })} placeholder="Téléphone" />
                <input aria-label="Email" className={champ} value={l.client_email ?? ""} onChange={(e) => maj(i, { client_email: e.target.value || null })} placeholder="Email" />
                <input aria-label="Adresse" className={champ} value={l.adresse} onChange={(e) => maj(i, { adresse: e.target.value })} placeholder="Adresse" />
                <input aria-label="CP / ville" className={champ} value={l.cp_ville ?? ""} onChange={(e) => maj(i, { cp_ville: e.target.value || null })} placeholder="CP / ville" />
                <DateAvecJour type="datetime-local" className={champ} value={l.date_debut ?? ""} onChange={(e) => maj(i, { date_debut: e.target.value || null })} />
                <label className="mt-1 flex items-center gap-2 text-xs">Jusqu'à <input type="time" className={champ} value={l.creneau_fin ?? ""} onChange={(e) => maj(i, { creneau_fin: e.target.value || null })} /></label>
                <select className={champ} value={l.type} onChange={(e) => maj(i, { type: e.target.value as Ligne["type"] })}>
                  <option value="installation">Installation</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="sav">SAV / dépannage</option>
                  <option value="visite">Visite technique</option>
                  <option value="controle">Contrôle</option>
                </select>
                <input className={`${champ} sm:col-span-2`} value={l.designation ?? ""} onChange={(e) => maj(i, { designation: e.target.value || null })} placeholder="Matériel / prestation" />
                <textarea className={`${champ} sm:col-span-3`} rows={2} value={l.notes ?? ""} onChange={(e) => maj(i, { notes: e.target.value || null })} placeholder="Notes" />
              </div>
              {!l.date_debut && <p className="text-[11px] text-muted-foreground mt-1">{existant && !l.nouveau ? "Date absente : date actuelle conservée." : "Date absente : mise à demain 9 h, à confirmer."}</p>}
            </div>
          ); })}
        </fieldset>

        {lignes.length > 0 && (
          <div className="flex justify-end mt-4">
            <Button type="button" disabled={!!busy || !lignes.some((l) => l.garder)} onClick={valider}
              className="hero-grad text-primary-foreground text-mono text-xs font-bold rounded-sm px-5 py-2.5 disabled:opacity-50">
              Enregistrer {lignes.filter((l) => l.garder).length} dossier(s)
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
