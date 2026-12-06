/** Centre de contrôle : agrégations de lecture seule pour l'écran de pilotage. */
import { CATEGORIES_PLANNING, categoriePlanning } from "@/lib/pilotage-planning";
import { operateurTerrain } from "@/lib/planning-terrain";

export type ChantierControle = {
  id: string;
  date_debut: string;
  statut: string;
  client_nom?: string | null;
  cp_ville?: string | null;
  technicien?: string | null;
  mission_technicien_id?: string | null;
  reseau_client?: string | null;
  partenaire?: string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  distance_km?: number | string | null;
  termine_at?: string | null;
  demarre_at?: string | null;
  probleme?: boolean | null;
  archive?: boolean | null;
  statut_facturation?: string | null;
  retour_complete_at?: string | null;
  chantier_valide?: boolean | null;
  date_a_confirmer?: boolean | null;
};

/** Clé de journée en heure locale (jamais UTC : un chantier de 20 h change de jour sinon). */
export function cleJour(valeur: string | Date): string {
  const d = valeur instanceof Date ? valeur : new Date(valeur);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function estAujourdhui(valeur: string | Date, ref: Date = new Date()): boolean {
  return cleJour(valeur) === cleJour(ref);
}

/** Rendez-vous du jour, annulations exclues. */
export function chantiersDuJour<T extends ChantierControle>(rows: T[], ref: Date = new Date()): T[] {
  const cle = cleJour(ref);
  return rows.filter((r) => r.statut !== "annule" && cleJour(r.date_debut) === cle);
}

export type PeriodeControle = "jour" | "semaine" | "mois" | "tous";

/** Filtre les chantiers selon la période choisie (annulations toujours exclues). */
export function filtrerPeriodeControle<T extends ChantierControle>(
  rows: T[],
  periode: PeriodeControle,
  ref: Date = new Date(),
): T[] {
  const actifs = rows.filter((r) => r.statut !== "annule");
  if (periode === "tous") return actifs;
  if (periode === "jour") {
    const cle = cleJour(ref);
    return actifs.filter((r) => cleJour(r.date_debut) === cle);
  }
  if (periode === "semaine") {
    const debut = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), 0, 0, 0, 0).getTime();
    const fin = debut + 7 * 86_400_000;
    return actifs.filter((r) => {
      const t = new Date(r.date_debut).getTime();
      return t >= debut && t < fin;
    });
  }
  const annee = ref.getFullYear();
  const mois = ref.getMonth();
  return actifs.filter((r) => {
    const d = new Date(r.date_debut);
    return d.getFullYear() === annee && d.getMonth() === mois;
  });
}

export type AvancementControle = {
  total: number;
  termines: number;
  restants: number;
  pourcentage: number;
};

/** Un chantier terminé = date de fin enregistrée ou statut de fin ; jamais la facturation. */
export function estTermineControle(r: ChantierControle): boolean {
  return Boolean(r.termine_at) || ["termine", "realise"].includes(r.statut);
}

export function avancementJour<T extends ChantierControle>(rows: T[]): AvancementControle {
  const total = rows.length;
  const termines = rows.filter((r) => estTermineControle(r)).length;
  return {
    total,
    termines,
    restants: total - termines,
    pourcentage: total ? Math.round((termines / total) * 100) : 0,
  };
}

/** Compteurs par catégorie de rangement, dans l'ordre du Planning, vides retirés. */
export function compterParCategorie<T extends ChantierControle>(rows: T[]) {
  const comptes = new Map<string, number>();
  for (const r of rows) {
    const cle = categoriePlanning(r);
    comptes.set(cle, (comptes.get(cle) ?? 0) + 1);
  }
  return CATEGORIES_PLANNING.map(({ id, label }) => ({
    id,
    label,
    total: comptes.get(id) ?? 0,
  })).filter((c) => c.total > 0);
}

export function cleNomEquipe(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Associe chaque prénom au nom complet le plus précis présent dans la liste. */
export function construireCarteNomsEquipe(noms: Array<string | null | undefined>): Map<string, string> {
  const completParPrenom = new Map<string, string>();
  for (const brutRaw of noms) {
    const brut = brutRaw?.trim();
    if (!brut) continue;
    const parts = cleNomEquipe(brut).split(" ");
    if (parts.length >= 2 && parts[0]) {
      const existant = completParPrenom.get(parts[0]);
      if (!existant || brut.length > existant.length) completParPrenom.set(parts[0], brut);
    }
  }
  return completParPrenom;
}

/** Ramène un prénom seul (« LASSANA ») au nom complet (« Lassana Thiam ») si connu. */
export function nomEquipeUnifie(
  brutRaw: string | null | undefined,
  completParPrenom: Map<string, string>,
  defaut = "À affecter",
): string {
  const brut = brutRaw?.trim();
  if (!brut) return defaut;
  const parts = cleNomEquipe(brut).split(" ");
  if (parts.length === 1 && parts[0] && completParPrenom.has(parts[0])) {
    return completParPrenom.get(parts[0])!;
  }
  return brut;
}

/** Charge de chaque intervenant ; fusionne prénom seul (« LASSANA ») et nom complet (« Lassana Thiam »). */
export function compterParTechnicien<T extends ChantierControle>(rows: T[]) {
  const completParPrenom = construireCarteNomsEquipe(rows.map((r) => r.technicien));
  const map = new Map<string, { nom: string; total: number; termines: number }>();
  for (const r of rows) {
    const nom = nomEquipeUnifie(r.technicien, completParPrenom, "À affecter");
    const cle = cleNomEquipe(nom);
    const entree = map.get(cle) ?? { nom, total: 0, termines: 0 };
    entree.total += 1;
    if (estTermineControle(r)) entree.termines += 1;
    map.set(cle, entree);
  }
  return [...map.values()].sort(
    (a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr"),
  );
}

/** Opérateurs du jour, orthographes ramenées au libellé officiel. */
export function compterParOperateur<T extends ChantierControle>(rows: T[]) {
  const map = new Map<string, number>();
  for (const r of rows) {
    const brut = (r.reseau_client ?? r.partenaire ?? "").trim();
    if (!brut) continue;
    const nom = operateurTerrain(brut);
    map.set(nom, (map.get(nom) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([nom, total]) => ({ nom, total }))
    .sort((a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr"));
}

/** Prochains rendez-vous à venir, avec un tolérance de 30 min de retard. */
export function prochainsChantiers<T extends ChantierControle>(
  rows: T[],
  ref: Date = new Date(),
  limite = 4,
): T[] {
  const maintenant = ref.getTime();
  return rows
    .filter((r) => r.statut !== "annule" && new Date(r.date_debut).getTime() >= maintenant - 30 * 60e3)
    .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime())
    .slice(0, limite);
}

/** Kilomètres planifiés du jour (allers enregistrés). */
export function kmDuJour<T extends ChantierControle>(rows: T[]): number {
  return Math.round(rows.reduce((t, r) => t + Number(r.distance_km ?? 0), 0));
}
