/** Rules for client hardware (charging stations entrusted by a contractor): reception, hand-over to a technician, installation on site. Browser-safe. */
export type StatutMateriel = "en_stock" | "remis" | "pose" | "retour";

export type BorneClient = {
  id: string;
  numero_serie: string;
  designation: string | null;
  operateur: string | null;
  statut: StatutMateriel;
  technicien_id: string | null;
  technicien_nom: string | null;
  rendezvous_id: string | null;
  chantier: string | null;
  recu_at: string | null;
  remis_at: string | null;
  pose_at: string | null;
  note: string | null;
};

export const STATUTS_MATERIEL: Record<StatutMateriel, { titre: string; court: string; pastille: string; carte: string; point: string }> = {
  en_stock: { titre: "En stock", court: "En stock", pastille: "bg-blue-100 text-blue-800", carte: "border-blue-200 bg-blue-50 text-blue-900", point: "bg-blue-600" },
  remis: { titre: "Chez le technicien", court: "Remise", pastille: "bg-amber-100 text-amber-900", carte: "border-amber-200 bg-amber-50 text-amber-900", point: "bg-amber-500" },
  pose: { titre: "Posées", court: "Posée", pastille: "bg-green-100 text-green-800", carte: "border-green-200 bg-green-50 text-green-900", point: "bg-green-600" },
  retour: { titre: "Bornes défectueuses", court: "Défectueuse", pastille: "bg-red-100 text-red-800", carte: "border-red-200 bg-red-50 text-red-900", point: "bg-red-600" },
};

const propre = (v: string) => v.normalize("NFKC").toUpperCase().replace(/[^A-Z0-9\-_/.]/g, "").slice(0, 64);

/** A scanned label can be a bare serial, « SN: … », or a web link carrying it: only the serial number is kept, in capitals. */
export function numeroSerieDepuisCode(code: string): string | null {
  const brut = code.trim();
  if (!brut) return null;
  const etiquette = brut.match(/(?:\bS\/?N\b|\bserial(?:\s*(?:number|no))?\b|n[°o]\s*(?:de\s*)?s[ée]rie)\s*[:=#]?\s*([A-Za-z0-9][A-Za-z0-9\-_/.]{3,})/i)?.[1];
  if (etiquette) return propre(etiquette) || null;
  if (/^https?:\/\//i.test(brut)) {
    try {
      const url = new URL(brut);
      const parametre = ["sn", "serial", "serialnumber", "id"].map((k) => url.searchParams.get(k)).find(Boolean);
      const dernier = url.pathname.split("/").filter(Boolean).pop();
      const v = propre(parametre ?? dernier ?? "");
      return v.length >= 4 ? v : null;
    } catch { return null; }
  }
  const premiereLigne = brut.split(/[\r\n;,|]/)[0] ?? "";
  const v = propre(premiereLigne);
  return v.length >= 4 ? v : null;
}

type Etat = { statut: StatutMateriel; technicien_id: string | null; technicien_nom?: string | null; chantier?: string | null } | null;
export type Decision = { ok: true; info: string | null } | { ok: false; message: string };

/** Reception: a serial number enters the stock once. */
export function peutRecevoir(existante: Etat): Decision {
  if (!existante) return { ok: true, info: null };
  if (existante.statut === "retour") return { ok: true, info: "Cette borne était déclarée défectueuse : elle revient en stock." };
  const ou = existante.statut === "en_stock" ? "déjà en stock" : existante.statut === "remis" ? `déjà remise à ${existante.technicien_nom ?? "un technicien"}` : `déjà posée${existante.chantier ? ` chez ${existante.chantier}` : ""}`;
  return { ok: false, message: `Borne ${ou} : elle n'a pas été ajoutée une seconde fois.` };
}

/** Hand-over: only a station that was received can be given, and never one already installed. */
export function peutRemettre(existante: Etat, technicienId: string): Decision {
  if (!existante) return { ok: false, message: "Borne inconnue : réceptionnez-la d'abord dans le stock." };
  if (existante.statut === "pose") return { ok: false, message: `Borne déjà posée${existante.chantier ? ` chez ${existante.chantier}` : ""} : elle ne peut plus être remise.` };
  if (existante.statut === "retour") return { ok: false, message: "Borne déclarée défectueuse : remettez-la en stock avant de la confier." };
  if (existante.statut === "remis" && existante.technicien_id === technicienId) return { ok: false, message: "Borne déjà remise à ce technicien." };
  return { ok: true, info: existante.statut === "remis" ? `Borne reprise à ${existante.technicien_nom ?? "l'autre technicien"}.` : null };
}

/** Installation scan on site: never blocks the technician, except for a station already installed elsewhere. */
export function peutPoser(existante: Etat, technicienId: string, memeChantier: boolean): Decision {
  if (!existante) return { ok: true, info: "Borne absente du stock : elle est enregistrée directement comme posée." };
  if (existante.statut === "pose") return memeChantier ? { ok: false, message: "Cette borne est déjà enregistrée sur ce chantier." } : { ok: false, message: `Cette borne est déjà posée${existante.chantier ? ` chez ${existante.chantier}` : " sur un autre chantier"}.` };
  if (existante.statut === "retour") return { ok: false, message: "Cette borne est déclarée défectueuse : ne la posez pas, prévenez le bureau." };
  if (existante.statut === "en_stock") return { ok: true, info: "Borne posée sans avoir été remise : le stock est mis à jour." };
  if (existante.technicien_id !== technicienId) return { ok: true, info: `Borne remise à ${existante.technicien_nom ?? "un collègue"} : elle est notée posée par vous.` };
  return { ok: true, info: null };
}

/** Defective station: declared by the office at any time, or by the technician on his own chantier; never one installed elsewhere. */
export function peutDeclarerDefectueuse(existante: Etat, origine: "bureau" | "technicien", memeChantier = false): Decision {
  if (!existante) return origine === "bureau" ? { ok: false, message: "Borne inconnue dans votre stock." } : { ok: true, info: "Borne absente du stock : elle est enregistrée comme défectueuse." };
  if (existante.statut === "retour") return { ok: false, message: "Cette borne est déjà déclarée défectueuse." };
  if (existante.statut === "pose" && origine === "technicien" && !memeChantier) return { ok: false, message: `Cette borne est posée${existante.chantier ? ` chez ${existante.chantier}` : " sur un autre chantier"} : prévenez le bureau.` };
  return { ok: true, info: null };
}

/** Removing a station from the list: only one still in stock (scan mistake) or one declared defective by mistake; the screen always asks to confirm first. */
export function peutSupprimerBorne(statut: StatutMateriel): Decision {
  if (statut === "en_stock" || statut === "retour") return { ok: true, info: null };
  return { ok: false, message: statut === "pose" ? "Borne déjà posée : elle ne peut plus être supprimée." : "Borne chez un technicien : remettez-la d’abord en stock." };
}

export function totauxMateriel(bornes: { statut: StatutMateriel }[]): Record<StatutMateriel, number> {
  const t: Record<StatutMateriel, number> = { en_stock: 0, remis: 0, pose: 0, retour: 0 };
  for (const b of bornes) t[b.statut]++;
  return t;
}

const cle = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Same operator whatever the typing (« qovoltis », « Qovoltis  ») : the first spelling already used is kept. */
export function nomOperateur(saisi: string | null | undefined, connus: string[]): string | null {
  const propre = (saisi ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!propre) return null;
  return connus.find((c) => cle(c) === cle(propre)) ?? propre;
}

/**
 * Files a scanned station under an operator without asking: the label names it (« …qovoltis.com/… »),
 * or its serial starts like the serials already filed under one single operator (4 characters at least).
 * Two operators equally close: nothing is guessed.
 */
export type OperateurDeclare = { nom: string; prefixe: string | null };

export function operateurPourSerie(numero: string, codeLu: string | null, bornes: { numero_serie: string; operateur: string | null }[], declares: OperateurDeclare[] = []): string | null {
  const classees = bornes.filter((b): b is { numero_serie: string; operateur: string } => !!b.operateur);
  const noms = [...new Set([...declares.map((d) => d.nom), ...classees.map((b) => b.operateur)])];
  const texte = cle(codeLu ?? "");
  const nomme = noms.filter((n) => cle(n).length >= 3 && texte.includes(cle(n)));
  if (nomme.length === 1) return nomme[0] ?? null;
  // Début de numéro déclaré par le partenaire (« QOP ») : le plus long l'emporte, dès la première borne.
  const debuts = declares.flatMap((d) => { const p = cle(d.prefixe ?? ""); return p.length >= 2 && cle(numero).startsWith(p) ? [{ nom: d.nom, n: p.length }] : []; }).sort((a, b) => b.n - a.n);
  if (debuts[0] && debuts[1]?.n !== debuts[0].n) return debuts[0].nom;
  const meilleur = new Map<string, number>();
  for (const b of classees) {
    let i = 0;
    while (i < numero.length && i < b.numero_serie.length && numero[i] === b.numero_serie[i]) i++;
    if (i >= 4 && i > (meilleur.get(b.operateur) ?? 0)) meilleur.set(b.operateur, i);
  }
  const tri = [...meilleur.entries()].sort((a, b) => b[1] - a[1]);
  const premier = tri[0];
  if (!premier || tri[1]?.[1] === premier[1]) return null;
  return premier[0];
}

/** Stock per operator, for the filter chips; stations without operator come last. */
export function operateursDuStock(bornes: { operateur: string | null; statut: StatutMateriel }[], declares: string[] = []): { nom: string | null; total: number; en_stock: number }[] {
  const m = new Map<string | null, { nom: string | null; total: number; en_stock: number }>();
  for (const nom of declares) m.set(nom, { nom, total: 0, en_stock: 0 });
  for (const b of bornes) {
    const o = m.get(b.operateur) ?? { nom: b.operateur, total: 0, en_stock: 0 };
    o.total++; if (b.statut === "en_stock") o.en_stock++;
    m.set(b.operateur, o);
  }
  return [...m.values()].sort((a, b) => (a.nom === null ? 1 : b.nom === null ? -1 : a.nom.localeCompare(b.nom, "fr")));
}
