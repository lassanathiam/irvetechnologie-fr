import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ScanLine, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScanCode, type ResultatScan } from "@/components/ScanCode";
import { annulerPoseBorneMission, borneDefectueuseMission, bornesMission, poserBorneMission } from "@/lib/mission-terrain.functions";

/** On site: the technician scans the station he installs; it leaves the stock and its serial number stays on the chantier. */
export function MissionBornes({ token, session, id }: { token: string; session: string; id: string }) {
  const qc = useQueryClient();
  const lire = useServerFn(bornesMission), poser = useServerFn(poserBorneMission), annuler = useServerFn(annulerPoseBorneMission), declarer = useServerFn(borneDefectueuseMission);
  const q = useQuery({ queryKey: ["mission-bornes", token, id], queryFn: () => lire({ data: { token, session, id } }) });
  const [scan, setScan] = useState<false | "pose" | "defaut">(false), [motif, setMotif] = useState(""), [erreur, setErreur] = useState<string | null>(null);
  const rafraichir = () => qc.invalidateQueries({ queryKey: ["mission-bornes", token, id] });
  const scanner = async (code: string): Promise<ResultatScan> => {
    const r = await poser({ data: { token, session, id, code } });
    void rafraichir();
    return { ok: true, message: `${r.numero_serie} — posée sur ce chantier${r.info ? ` · ${r.info}` : ""}` };
  };
  const signaler = async (code: string): Promise<ResultatScan> => {
    const r = await declarer({ data: { token, session, id, code, motif: motif.trim() || null } });
    void rafraichir();
    return { ok: true, message: `${r.numero_serie} — déclarée défectueuse, le bureau est prévenu${r.info ? ` · ${r.info}` : ""}` };
  };
  const retirer = async (borneId: string, numero: string) => {
    if (!window.confirm(`Retirer la borne ${numero} de ce chantier ?`)) return;
    setErreur(null);
    try { await annuler({ data: { token, session, id, borne_id: borneId } }); await rafraichir(); }
    catch (e) { setErreur(e instanceof Error ? e.message : "Annulation impossible."); }
  };
  const posees = q.data?.posees ?? [], remises = q.data?.remises ?? [], defectueuses = q.data?.defectueuses ?? [];
  return (
    <div className="mt-2 rounded-lg border border-border bg-card p-3">
      <Button className="h-12 w-full text-base font-bold" onClick={() => setScan("pose")}><ScanLine />Scanner la borne posée</Button>
      <Button variant="outline" className="mt-2 h-11 w-full border-red-300 text-base font-bold text-red-700" onClick={() => { setMotif(""); setScan("defaut"); }}><TriangleAlert />Déclarer une borne défectueuse</Button>
      {posees.length > 0 && <ul className="mt-2 space-y-1.5">
        {posees.map((b) => <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-green-600/40 bg-green-600/10 px-2.5 py-1.5">
          <span className="min-w-0"><span className="block break-all font-mono text-sm font-bold">{b.numero_serie}</span>{(b.operateur || b.designation) && <span className="block text-xs text-muted-foreground">{[b.operateur, b.designation].filter(Boolean).join(" · ")}</span>}</span>
          <button type="button" aria-label={`Retirer la borne ${b.numero_serie}`} onClick={() => void retirer(b.id, b.numero_serie)} className="grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted"><X className="size-4" /></button>
        </li>)}
      </ul>}
      {defectueuses.length > 0 && <ul className="mt-2 space-y-1.5">
        {defectueuses.map((b) => <li key={b.id} className="rounded-md border border-red-600/40 bg-red-600/10 px-2.5 py-1.5">
          <span className="block break-all font-mono text-sm font-bold">{b.numero_serie} — défectueuse</span>{b.note && <span className="block text-xs text-muted-foreground">{b.note}</span>}
        </li>)}
      </ul>}
      {erreur && <p role="alert" className="mt-2 text-sm font-semibold text-red-600">{erreur}</p>}
      <p className="mt-2 text-xs text-muted-foreground">{posees.length ? `${posees.length} borne${posees.length > 1 ? "s" : ""} enregistrée${posees.length > 1 ? "s" : ""} sur ce chantier.` : "Aucune borne scannée sur ce chantier."}{remises.length ? ` ${remises.length} borne${remises.length > 1 ? "s vous ont été remises" : " vous a été remise"} : ${remises.map((b) => b.numero_serie).join(", ")}.` : ""}</p>
      {scan === "pose" && <ScanCode titre="Borne posée" aide="Visez le QR code ou le code-barres du numéro de série de la borne que vous venez de poser." onCode={scanner} onClose={() => setScan(false)} />}
      {scan === "defaut" && <ScanCode titre="Borne défectueuse" aide="Visez le QR code ou le code-barres du numéro de série de la borne défectueuse. Elle ne sera pas comptée comme posée et le bureau est prévenu." onCode={signaler} onClose={() => setScan(false)}
        entete={<label className="block text-sm font-semibold">Quel est le problème ? (facultatif)<input value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={200} placeholder="Ex. écran cassé, ne s'allume pas" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 text-base" /></label>} />}
    </div>
  );
}
