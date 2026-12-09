import { useEffect, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, Keyboard, ScanLine, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type ResultatScan = { ok: boolean; message: string };

/** Camera scanner for QR codes and barcodes, with typing as a fallback. Only what the square viewfinder shows is read, and only the code closest to its centre, so a carton carrying several labels never files the wrong one. */
const ZOOMS = [1, 2, 3] as const;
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
  const [zoom, setZoom] = useState<number>(1), [zoomNatif, setZoomNatif] = useState(false);
  const piste = useRef<MediaStreamTrack | null>(null);
  // Agrandissement appliqué à l'image quand l'appareil ne sait pas zoomer lui-même.
  const zoomImage = useRef(1); zoomImage.current = zoomNatif ? 1 : zoom;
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
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        const p = flux.getVideoTracks()[0] ?? null;
        piste.current = p;
        // Mise au point continue et zoom de l'appareil quand le téléphone les propose.
        const capacites = (p?.getCapabilities?.() ?? {}) as { zoom?: { min: number; max: number }; focusMode?: string[] };
        if (p && capacites.focusMode?.includes("continuous")) await p.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => undefined);
        if (capacites.zoom && capacites.zoom.max >= 2) setZoomNatif(true);
        const v = video.current;
        if (arret || !v) { flux.getTracks().forEach((t) => t.stop()); return; }
        v.srcObject = flux;
        await v.play();
        const { BarcodeDetector } = await import("barcode-detector/ponyfill");
        const detecteur = new BarcodeDetector({ formats: ["qr_code", "data_matrix", "code_128", "code_39", "code_93", "ean_13", "ean_8", "itf", "codabar", "pdf417", "aztec"] });
        setCamera("active");
        const toile = document.createElement("canvas"), dessin = toile.getContext("2d", { willReadFrequently: true });
        const boucle = async () => {
          if (arret) return;
          try {
            if (actif.current && !occupe.current && v.readyState >= 2) {
              // Seul le carré visible à l'écran est lu ; parmi plusieurs codes, le plus proche du centre l'emporte.
              const cote = Math.min(v.videoWidth, v.videoHeight) / zoomImage.current, taille = Math.round(Math.min(cote, 900));
              let code: string | undefined;
              if (dessin && taille > 0) {
                toile.width = taille; toile.height = taille;
                dessin.drawImage(v, (v.videoWidth - cote) / 2, (v.videoHeight - cote) / 2, cote, cote, 0, 0, taille, taille);
                const lus = await detecteur.detect(toile);
                const ecart = (b: { boundingBox: DOMRectReadOnly }) => Math.hypot(b.boundingBox.x + b.boundingBox.width / 2 - taille / 2, b.boundingBox.y + b.boundingBox.height / 2 - taille / 2);
                code = lus.filter((b) => b.rawValue?.trim()).sort((a, b) => ecart(a) - ecart(b))[0]?.rawValue.trim();
              }
              // Le même code reste devant l'objectif : il n'est relu qu'après quelques secondes.
              if (code && (code !== dernier.code || Date.now() - dernier.a > 4000)) { dernier.code = code; dernier.a = Date.now(); await envoi.current(code); }
            }
          } catch { /* image illisible : on réessaie */ }
          minuterie = setTimeout(() => void boucle(), 40);
        };
        void boucle();
      } catch { if (!arret) setCamera("indisponible"); }
    })();
    return () => { arret = true; if (minuterie) clearTimeout(minuterie); flux?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const zoomer = (z: number) => {
    setZoom(z);
    const p = piste.current, c = (p?.getCapabilities?.() ?? {}) as { zoom?: { min: number; max: number } };
    if (p && zoomNatif && c.zoom) void p.applyConstraints({ advanced: [{ zoom: Math.min(c.zoom.max, Math.max(c.zoom.min, z)) } as MediaTrackConstraintSet] }).catch(() => undefined);
  };
  const reussis = journal.filter((j) => j.ok).length;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ScanLine className="size-5 text-primary" />{titre}</DialogTitle></DialogHeader>
        {entete}
        <div className="relative overflow-hidden rounded-xl bg-black">
          <video ref={video} playsInline muted className="aspect-square w-full object-cover" style={{ transform: `scale(${zoomNatif ? 1 : zoom})` }} data-testid="scan-video" />
          <span className="pointer-events-none absolute inset-[9%] rounded-2xl border-4 border-white/90 shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
          {camera === "active" && <div role="group" aria-label="Zoom" className="absolute inset-x-0 bottom-2 flex justify-center gap-2">
            {ZOOMS.map((z) => <button key={z} type="button" aria-pressed={zoom === z} onClick={() => zoomer(z)} className={`min-h-11 min-w-14 rounded-full px-3 text-base font-bold ${zoom === z ? "bg-white text-black" : "bg-black/60 text-white"}`}>×{z}</button>)}
          </div>}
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
