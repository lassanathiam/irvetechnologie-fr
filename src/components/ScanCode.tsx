import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Keyboard, ScanLine, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type ResultatScan = { ok: boolean; message: string };

/** Camera scanner for QR codes and barcodes, with typing as a fallback; it keeps scanning so several stations can be read in a row. */
export function ScanCode({ titre, aide, entete, pret = true, attente = "Choisissez d'abord le technicien.", onCode, onClose }: {
  titre: string;
  aide: string;
  entete?: ReactNode;
  /** False while a required choice (the technician, for instance) is still missing: nothing is read. */
  pret?: boolean;
  /** Message shown over the camera while `pret` is false. */
  attente?: string;
  onCode: (code: string) => Promise<ResultatScan>;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<"demarrage" | "active" | "indisponible">("demarrage");
  const [manuel, setManuel] = useState("");
  const [journal, setJournal] = useState<(ResultatScan & { code: string; cle: number })[]>([]);
  const occupe = useRef(false);
  const traiter = useRef(onCode); traiter.current = onCode;
  const actif = useRef(pret); actif.current = pret;

  const envoyer = async (code: string) => {
    if (occupe.current) return;
    occupe.current = true;
    let r: ResultatScan;
    try { r = await traiter.current(code); } catch (e) { r = { ok: false, message: e instanceof Error ? e.message : "Enregistrement impossible." }; }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(r.ok ? 80 : [60, 60, 60]);
    setJournal((j) => [{ ...r, code, cle: Date.now() }, ...j].slice(0, 30));
    occupe.current = false;
  };
  const envoi = useRef(envoyer); envoi.current = envoyer;

  useEffect(() => {
    let arret = false, flux: MediaStream | null = null, minuterie: ReturnType<typeof setTimeout> | undefined;
    const dernier = { code: "", a: 0 };
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("camera");
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
        const v = video.current;
        if (arret || !v) { flux.getTracks().forEach((t) => t.stop()); return; }
        v.srcObject = flux;
        await v.play();
        const { BarcodeDetector } = await import("barcode-detector/ponyfill");
        const detecteur = new BarcodeDetector({ formats: ["qr_code", "data_matrix", "code_128", "code_39", "code_93", "ean_13", "ean_8", "itf", "codabar", "pdf417", "aztec"] });
        setCamera("active");
        const boucle = async () => {
          if (arret) return;
          try {
            if (actif.current && !occupe.current && v.readyState >= 2) {
              const code = (await detecteur.detect(v))[0]?.rawValue?.trim();
              // Le même code reste devant l'objectif : il n'est relu qu'après quelques secondes.
              if (code && (code !== dernier.code || Date.now() - dernier.a > 4000)) { dernier.code = code; dernier.a = Date.now(); await envoi.current(code); }
            }
          } catch { /* image illisible : on réessaie */ }
          minuterie = setTimeout(() => void boucle(), 250);
        };
        void boucle();
      } catch { if (!arret) setCamera("indisponible"); }
    })();
    return () => { arret = true; if (minuterie) clearTimeout(minuterie); flux?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const reussis = journal.filter((j) => j.ok).length;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ScanLine className="size-5 text-primary" />{titre}</DialogTitle></DialogHeader>
        {entete}
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" data-testid="scan-video" />
          <span className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80" />
          {camera !== "active" && <p className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center text-sm font-semibold text-white">{camera === "demarrage" ? "Ouverture de l'appareil photo…" : "Appareil photo indisponible : saisissez le numéro ci-dessous."}</p>}
          {camera === "active" && !pret && <p className="absolute inset-0 grid place-items-center bg-black/70 p-4 text-center text-sm font-semibold text-white">{attente}</p>}
        </div>
        <p className="text-sm text-muted-foreground">{aide}</p>
        <form className="grid grid-cols-[minmax(0,1fr)_auto] gap-2" onSubmit={(e) => { e.preventDefault(); const c = manuel.trim(); if (!c || !pret) return; setManuel(""); void envoyer(c); }}>
          <label className="min-w-0 text-sm font-semibold"><span className="flex items-center gap-1"><Keyboard className="size-4" />Numéro de série à la main</span>
            <input value={manuel} onChange={(e) => setManuel(e.target.value)} autoCapitalize="characters" autoCorrect="off" className="mt-1 w-full rounded-lg border border-border bg-background p-2.5 font-mono text-base" placeholder="Ex. QB-2024-00871" /></label>
          <Button type="submit" className="self-end" disabled={!manuel.trim() || !pret}>Ajouter</Button>
        </form>
        {journal.length > 0 && <div aria-live="polite" className="space-y-1.5">
          <p className="text-sm font-bold">{reussis} borne{reussis > 1 ? "s" : ""} enregistrée{reussis > 1 ? "s" : ""}</p>
          {journal.map((j) => <p key={j.cle} className={`flex items-start gap-2 rounded-lg border p-2 text-sm ${j.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}>{j.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <TriangleAlert className="mt-0.5 size-4 shrink-0" />}<span className="min-w-0 break-words">{j.message}</span></p>)}
        </div>}
        <Button variant="outline" className="h-12 w-full text-base font-bold" onClick={onClose}>Terminer</Button>
      </DialogContent>
    </Dialog>
  );
}
