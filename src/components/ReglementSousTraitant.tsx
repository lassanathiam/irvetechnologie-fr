import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { definirReglementSousTraitant } from "@/lib/partenaires.functions";
import { libelleRetenue, listeIntervenants, partSousTraitant } from "@/lib/sous-traitance";

const CHAMP = "mt-1 w-full rounded-sm border border-border bg-input px-3 py-2 text-sm";

/** Retenue de l'entreprise et coordonnées bancaires d'un sous-traitant : visibles de l'équipe uniquement. */
export function ReglementSousTraitant({ id, retenuePct, iban, bic, intervenants, onSaved }: { id: string; retenuePct: number; iban: string | null; bic: string | null; intervenants: string[]; onSaved: () => Promise<unknown> }) {
  const enregistrer = useServerFn(definirReglementSousTraitant);
  const [ouvert, setOuvert] = useState(false);
  const [taux, setTaux] = useState(String(retenuePct).replace(".", ","));
  const [vIban, setIban] = useState(iban ?? "");
  const [vBic, setBic] = useState(bic ?? "");
  const [noms, setNoms] = useState(intervenants.join(", "));
  const [erreur, setErreur] = useState("");
  const [busy, setBusy] = useState(false);
  const exemple = partSousTraitant(300, retenuePct);

  async function valider() {
    const n = Number(taux.replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 90) return setErreur("Indiquez une retenue entre 0 et 90 %.");
    setBusy(true); setErreur("");
    try { await enregistrer({ data: { id, retenue_pct: n, iban: vIban, bic: vBic, intervenants: listeIntervenants(noms) } }); await onSaved(); setOuvert(false); }
    catch (e) { setErreur(e instanceof Error ? e.message.includes("IBAN") ? "IBAN invalide." : e.message.includes("BIC") ? "BIC invalide." : "Enregistrement impossible." : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }

  return (
    <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-xs">
      <p>
        <strong>Retenue IRVE : {libelleRetenue(retenuePct)}</strong> sur chaque prestation — sur 300 €, vous gardez {exemple.retenue} € et il touche {exemple.part} €.{" "}
        <button type="button" className="underline hover:text-primary" onClick={() => setOuvert((o) => !o)}>{ouvert ? "fermer" : "modifier"}</button>
      </p>
      <p className="mt-1 text-muted-foreground">{iban ? `IBAN ${iban}${bic ? ` · BIC ${bic}` : ""}` : "IBAN non renseigné"} · jamais visible des donneurs d’ordre.</p>
      <p className="mt-1">
        {intervenants.length
          ? <>Tout chantier confié à <strong>{intervenants.join(", ")}</strong> lui est rattaché automatiquement.</>
          : "Aucun intervenant indiqué : les chantiers sont à lui rattacher un par un."}
      </p>
      {ouvert && (
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <label>Retenue (%)<input inputMode="decimal" value={taux} onChange={(e) => setTaux(e.target.value)} className={CHAMP} /></label>
          <label>IBAN<input value={vIban} onChange={(e) => setIban(e.target.value)} className={CHAMP} autoComplete="off" /></label>
          <label>BIC<input value={vBic} onChange={(e) => setBic(e.target.value)} className={CHAMP} autoComplete="off" /></label>
          <label className="sm:col-span-3">Ses intervenants (noms tels qu’ils sont écrits dans le Planning, séparés par une virgule)<input value={noms} onChange={(e) => setNoms(e.target.value)} className={CHAMP} autoComplete="off" /></label>
          {erreur && <p role="alert" className="text-destructive sm:col-span-3">{erreur}</p>}
          <button type="button" disabled={busy} onClick={() => void valider()} className="rounded-sm bg-primary px-3 py-2 font-semibold text-primary-foreground disabled:opacity-60 sm:col-span-3">{busy ? "Enregistrement…" : "Enregistrer"}</button>
        </div>
      )}
    </div>
  );
}
