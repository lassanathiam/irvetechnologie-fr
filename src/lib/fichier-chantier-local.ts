/** All document reading runs in the browser; OCR downloads engines, never sends the document. */
async function ocrLocal(image: Blob | HTMLCanvasElement): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  // The engine script is loaded as plain text and handed over as a blob: a served URL can be rewritten as a module, which a worker refuses.
  const source = await import("tesseract.js/dist/worker.min.js?raw");
  const workerPath = URL.createObjectURL(new Blob([source.default], { type: "text/javascript" }));
  const worker = await createWorker("fra", 1, { workerPath });
  try {
    // Lecture mot par mot : une feuille penchée ou un tableau ne mélangent plus les lignes, reconstruites ensuite.
    await worker.setParameters({ tessedit_pageseg_mode: "11" as never });
    const { data } = await worker.recognize(image, {}, { text: true, blocks: true });
    const mots: MotLu[] = (data.blocks ?? []).flatMap((bl) => bl.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => (
      { texte: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1, confiance: w.confidence })))));
    return mots.length ? lignesDepuisMots(mots) : data.text;
  }
  finally { await worker.terminate(); URL.revokeObjectURL(workerPath); }
}

export type MotLu = { texte: string; x0: number; x1: number; y0: number; y1: number; confiance: number };

/** Rebuilds text lines from word positions: each word joins the line whose last word sits at its height, so a tilted page keeps label and value together. */
export function lignesDepuisMots(mots: MotLu[]): string {
  const utiles = mots.filter((m) => m.texte.trim() && m.confiance >= 30).sort((a, b) => a.x0 - b.x0);
  const lignes: MotLu[][] = [];
  for (const m of utiles) {
    const cy = (m.y0 + m.y1) / 2;
    let choix: MotLu[] | null = null, ecart = Infinity;
    for (const l of lignes) {
      const d = l[l.length - 1];
      if (!d || m.x0 < d.x1 - 5) continue;
      const e = Math.abs(cy - (d.y0 + d.y1) / 2);
      if (e < 0.55 * Math.max(m.y1 - m.y0, d.y1 - d.y0, 20) && e < ecart) { choix = l; ecart = e; }
    }
    if (choix) choix.push(m); else lignes.push([m]);
  }
  return lignes.sort((a, b) => (a[0]?.y0 ?? 0) + (a[0]?.y1 ?? 0) - (b[0]?.y0 ?? 0) - (b[0]?.y1 ?? 0)).map((l) => l.map((m) => m.texte.trim()).join(" ")).join("\n");
}

/** Phone photos are redrawn upright at a readable size: heavy pictures are accepted and OCR stays fast. */
async function dessinerPhoto(f: Blob, cote: number, lisible: boolean): Promise<HTMLCanvasElement | null> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch { return null; }
  const k = Math.min(1, cote / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * k)); canvas.height = Math.max(1, Math.round(bmp.height * k));
  const ctx = canvas.getContext("2d", { willReadFrequently: lisible });
  if (!ctx) { bmp.close(); return null; }
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height); bmp.close();
  if (lisible) {
    // Fond local : la même photo réduite 32 fois puis agrandie, soit la clarté moyenne du papier autour de chaque point.
    const petit = document.createElement("canvas");
    petit.width = Math.max(1, Math.round(canvas.width / 32)); petit.height = Math.max(1, Math.round(canvas.height / 32));
    const fond = document.createElement("canvas");
    fond.width = canvas.width; fond.height = canvas.height;
    const cp = petit.getContext("2d"), cf = fond.getContext("2d", { willReadFrequently: true });
    if (cp && cf) {
      cp.imageSmoothingQuality = "high"; cp.drawImage(canvas, 0, 0, petit.width, petit.height);
      cf.imageSmoothingQuality = "high"; cf.drawImage(petit, 0, 0, fond.width, fond.height);
      const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
      egaliserEclairage(img.data, cf.getImageData(0, 0, fond.width, fond.height).data);
      ctx.putImageData(img, 0, 0);
    }
    petit.width = 0; fond.width = 0;
  }
  return canvas;
}

const clair = (px: Uint8ClampedArray, i: number) => Math.max(px[i] ?? 0, px[i + 1] ?? 0, px[i + 2] ?? 0);

/** Greyscale where each point is compared with the paper around it: shadows and uneven light stop hiding the text. */
export function egaliserEclairage(px: Uint8ClampedArray, fond: Uint8ClampedArray): void {
  for (let i = 0; i < px.length; i += 4) {
    // Canal le plus clair : un surligneur jaune ou vert devient blanc, l'encre noire reste noire.
    const rapport = clair(px, i) / Math.max(1, clair(fond, i));
    const g = Math.max(0, Math.min(255, Math.round(((rapport - 0.45) / 0.45) * 255)));
    px[i] = g; px[i + 1] = g; px[i + 2] = g;
  }
}

const estPhoto = (f: File) => f.type.startsWith("image/") || /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name);

/** Returns a lighter JPEG copy of a phone photo before upload; other files and unreadable pictures come back untouched. */
export async function allegerPhoto(f: File): Promise<File> {
  if (!estPhoto(f) || (f.size <= 2_500_000 && /^image\/(jpeg|png|webp)$/.test(f.type))) return f;
  const canvas = await dessinerPhoto(f, 2600, false);
  if (!canvas) return f;
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  canvas.width = 0; canvas.height = 0;
  if (!blob) return f;
  return new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Reads every sheet row by row; dates and hours are written the French way (the default export swaps day and month and drops hours). */
export async function texteClasseur(donnees: ArrayBuffer): Promise<string> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(donnees, { cellNF: true });
  return wb.SheetNames.map((n) => {
    const sheet = wb.Sheets[n];
    const ref = sheet?.["!ref"];
    if (!sheet || !ref) return "";
    const zone = XLSX.utils.decode_range(ref);
    const lignes: string[] = [];
    for (let r = zone.s.r; r <= Math.min(zone.e.r, zone.s.r + 5000); r++) {
      const cells: string[] = [];
      for (let c = zone.s.c; c <= Math.min(zone.e.c, zone.s.c + 80); c++) {
        const cell = sheet[XLSX.utils.encode_cell({ r, c })] as { t?: string; v?: unknown; w?: string; z?: unknown } | undefined;
        let v = "";
        if (cell?.v instanceof Date) {
          const d = cell.v;
          v = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}${d.getHours() || d.getMinutes() ? ` ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : ""}`;
        } else if (cell?.t === "n" && typeof cell.v === "number" && typeof cell.z === "string" && XLSX.SSF.is_date(cell.z)) {
          const d = XLSX.SSF.parse_date_code(cell.v) as { y: number; m: number; d: number; H: number; M: number } | null;
          const heure = d ? `${pad2(d.H)}:${pad2(d.M)}` : "";
          const jour = d ? `${pad2(d.d)}/${pad2(d.m)}/${d.y}` : "";
          v = !d ? String(cell.w ?? cell.v) : cell.v < 1 ? heure : d.H || d.M ? `${jour} ${heure}` : jour;
        } else if (cell) v = String(cell.w ?? cell.v ?? "");
        cells.push(v.replace(/[\t\r\n]+/g, " ").trim());
      }
      if (cells.some(Boolean)) lignes.push(cells.join("\t"));
    }
    return lignes.join("\n");
  }).filter(Boolean).join("\n\n");
}

/** CSV is kept as written (no date conversion); commas become columns only when no other separator is used. */
export function texteCsv(donnees: ArrayBuffer): string {
  let t: string;
  try { t = new TextDecoder("utf-8", { fatal: true }).decode(donnees); } catch { t = new TextDecoder("windows-1252").decode(donnees); }
  t = t.replace(/^\ufeff/, "");
  const premiere = t.split(/\r?\n/).find((l) => l.trim()) ?? "";
  if (!/[\t;]/.test(premiere) && premiere.includes(",")) t = t.split(/\r?\n/).map((l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, "")).join("\t")).join("\n");
  return t.replace(/"/g, "");
}

export async function texteFichierSansIA(f: File): Promise<string> {
  const nom = f.name.toLowerCase();
  if (estPhoto(f)) {
    const canvas = await dessinerPhoto(f, 2600, true);
    if (!canvas) throw new Error("Photo illisible sur cet appareil : enregistrez-la en JPEG ou envoyez une capture d’écran.");
    try { return await ocrLocal(canvas); } finally { canvas.width = 0; canvas.height = 0; }
  }
  if (f.size > 10_000_000) throw new Error("Fichier trop lourd (10 Mo maximum).");
  if (/\.(txt|md)$/.test(nom) || f.type === "text/plain") return f.text();
  if (/\.csv$/.test(nom)) return texteCsv(await f.arrayBuffer());
  if (/\.(xlsx|xls|ods)$/.test(nom)) return texteClasseur(await f.arrayBuffer());
  if (f.type === "application/pdf" || nom.endsWith(".pdf")) {
    const pdfjs = await import("pdfjs-dist");
    const workerUrl = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl.default;
    const doc = await pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise;
    try {
      if (doc.numPages > 50) throw new Error("PDF de plus de 50 pages : divisez-le avant l’import.");
      const pages: string[] = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        let text = "", y: number | undefined, finX: number | undefined;
        for (const item of content.items) {
          if (!("str" in item)) continue;
          const nextY = item.transform[5];
          const x = item.transform[4] ?? 0;
          const taille = Math.abs(item.transform[0] ?? 10) || 10;
          const nouvelleLigne = y !== undefined && Math.abs((nextY ?? y) - y) > 3;
          // Les PDF qui découpent chaque lettre : pas d'espace quand le morceau suit immédiatement le précédent.
          const colle = !nouvelleLigne && finX !== undefined && x - finX < taille * 0.15 && !/\s$/.test(text) && !/^\s/.test(item.str);
          text += (nouvelleLigne ? "\n" : colle || text === "" ? "" : " ") + item.str;
          if (item.hasEOL) text += "\n";
          y = nextY; finX = x + (item.width ?? 0);
        }
        if (text.trim().length < 15) {
          const viewport = page.getViewport({ scale: Math.min(3, 2800 / page.getViewport({ scale: 1 }).width) });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Lecture du PDF impossible.");
          await page.render({ canvasContext: context, viewport }).promise;
          text = await ocrLocal(canvas);
          canvas.width = 0; canvas.height = 0;
        }
        pages.push(text); page.cleanup();
      }
      return pages.join("\n\n");
    } finally { await doc.destroy(); }
  }
  throw new Error("Format non supporté : texte, photo, PDF, Excel ou CSV.");
}