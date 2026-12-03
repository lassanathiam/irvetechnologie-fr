import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { coordonneesCanvas, dimensionsCanvas } from "@/lib/signature-canvas";

type Props = {
  label: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
};

/** Zone de signature manuscrite (doigt sur mobile, souris sur ordinateur). */
export function SignaturePad({ label, value, onChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const hasStroke = useRef(Boolean(value));
  const ratioRef = useRef(1);
  const [, setEmpty] = useState(!value);

  function configurerContexte(ctx: CanvasRenderingContext2D, ratio: number) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = Math.max(2, 2 * ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
  }

  function synchroniserTaille(canvas: HTMLCanvasElement) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const { width, height, ratio } = dimensionsCanvas(rect.width, rect.height, window.devicePixelRatio || 1);
    ratioRef.current = ratio;
    if (canvas.width === width && canvas.height === height) {
      const ctx = canvas.getContext("2d");
      if (ctx) configurerContexte(ctx, ratio);
      return;
    }
    let sauvegarde: HTMLCanvasElement | null = null;
    if (hasStroke.current && canvas.width > 0 && canvas.height > 0) {
      sauvegarde = document.createElement("canvas");
      sauvegarde.width = canvas.width;
      sauvegarde.height = canvas.height;
      sauvegarde.getContext("2d")?.drawImage(canvas, 0, 0);
    }
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (sauvegarde) ctx.drawImage(sauvegarde, 0, 0, width, height);
    configurerContexte(ctx, ratio);
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    synchroniserTaille(canvas);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => synchroniserTaille(canvas));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    return coordonneesCanvas(e.clientX, e.clientY, rect, canvas.width, canvas.height);
  }

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!hasStroke.current) synchroniserTaille(canvas);
    e.currentTarget.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    configurerContexte(ctx, ratioRef.current);
    drawing.current = true;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
    ctx.stroke();
    hasStroke.current = true;
    setEmpty(false);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  /** Export léger (JPEG sur fond blanc, largeur max 900 px) : indispensable en 4G. */
  function exportSignature(canvas: HTMLCanvasElement): string | null {
    try {
      const scale = Math.min(1, 900 / Math.max(1, canvas.width));
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round(canvas.width * scale));
      out.height = Math.max(1, Math.round(canvas.height * scale));
      const ctx = out.getContext("2d");
      if (!ctx) return canvas.toDataURL("image/jpeg", 0.7);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, out.width, out.height);
      ctx.drawImage(canvas, 0, 0, out.width, out.height);
      return out.toDataURL("image/jpeg", 0.7);
    } catch {
      return null;
    }
  }

  function end() {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(hasStroke.current ? exportSignature(canvas) : null);
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    hasStroke.current = false;
    setEmpty(true);
    onChange(null);
  }


  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-mono text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
        <button
          type="button"
          onClick={clear}
          className="text-mono text-[11px] inline-flex items-center gap-1 text-muted-foreground hover:text-primary transition"
        >
          <Eraser className="h-3 w-3" /> Effacer
        </button>
      </div>
      <canvas
        ref={canvasRef}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={end}
        style={{ touchAction: "none" }}
        className="block w-full h-36 bg-white rounded-sm border border-border touch-none select-none cursor-crosshair"
      />
      <p className="text-[11px] text-muted-foreground mt-1">
        Signez directement avec le doigt ou la souris — ou laissez vide pour signer sur le papier après impression.
      </p>
    </div>
  );
}
