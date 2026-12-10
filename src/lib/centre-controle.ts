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
  probleme_note?: string | null;
  echec_motif?: string | null;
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

export type PeriodeControle = "jour" | "semaine" | "mois" | "tous" | "dates";

/** Plage choisie à la main (AAAA-MM-JJ, bornes incluses). */
export type PlageControle = { debut: string; fin: string };

/** Filtre les chantiers selon la période choisie (annulations toujours exclues). */
export function filtrerPeriodeControle<T extends ChantierControle>(
  rows: T[],
  periode: PeriodeControle,
  ref: Date = new Date(),
  plage?: PlageControle | null,
): T[] {
  const actifs = rows.filter((r) => r.statut !== "annule");
  if (periode === "tous") return actifs;
  if (periode === "dates") {
    if (!plage?.debut && !plage?.fin) return actifs;
    const a = plage.debut || "0000-01-01";
    const b = plage.fin || "9999-12-31";
    const [min, max] = a <= b ? [a, b] : [b, a];
    return actifs.filter((r) => {
      const c = cleJour(r.date_debut);
      return c >= min && c <= max;
    });
  }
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
export function compterParCategorie<T extends ChantierControle>(rows: T[], maintenant: number = Date.now()) {
  const comptes = new Map<string, number>();
  for (const r of rows) {
    const cle = categoriePlanning(r, maintenant);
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
export function compterParTechnicien<T extends ChantierControle>(rows: T[], nomsActifs: string[] = []) {
  const completParPrenom = construireCarteNomsEquipe([...nomsActifs, ...rows.map((r) => r.technicien)]);
  const map = new Map<string, { nom: string; total: number; termines: number; jours: Set<string> }>();
  for (const brut of nomsActifs) {
    const nom = nomEquipeUnifie(brut, completParPrenom);
    map.set(cleNomEquipe(nom), { nom, total: 0, termines: 0, jours: new Set<string>() });
  }
  for (const r of rows) {
    const nom = nomEquipeUnifie(r.technicien, completParPrenom, "À affecter");
    const cle = cleNomEquipe(nom);
    const entree = map.get(cle) ?? { nom, total: 0, termines: 0, jours: new Set<string>() };
    entree.total += 1;
    if (estTermineControle(r)) {
      entree.termines += 1;
      entree.jours.add(cleJour(r.date_debut));
    }
    map.set(cle, entree);
  }
  return [...map.values()].map(({ jours, ...e }) => ({
    ...e,
    /** Cadence : chantiers terminés par jour travaillé (jours ayant au moins un chantier terminé). */
    cadence: jours.size ? Math.round((e.termines / jours.size) * 10) / 10 : 0,
  })).sort(
    (a, b) => b.total - a.total || a.nom.localeCompare(b.nom, "fr"),
  );
}

/** Opérateurs du jour, orthographes ramenées au libellé officiel. */
export function compterParOperateur<T extends ChantierControle>(rows: T[]) {
  const map = new Map<string, { nom: string; total: number; enCours: number; termines: number }>();
  for (const r of rows) {
    const brut = (r.reseau_client ?? r.partenaire ?? "").trim();
    if (!brut) continue;
    const nom = operateurTerrain(brut);
    const e = map.get(nom) ?? { nom, total: 0, enCours: 0, termines: 0 };
    e.total += 1;
    if (estTermineControle(r)) e.termines += 1;
    else e.enCours += 1;
    map.set(nom, e);
  }
  return [...map.values()].sort(
    (a, b) => b.enCours - a.enCours || b.total - a.total || a.nom.localeCompare(b.nom, "fr"),
  );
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

/** Département (2 premiers chiffres du code postal) lu dans « CP Ville ». */
export function departementChantier(cpVille?: string | null): string | null {
  const m = (cpVille ?? "").match(/\b(\d{2})\d{3}\b/);
  return m ? m[1]! : null;
}

/** Rendez-vous à venir sur N jours (par défaut une semaine), regroupés par jour. */
export function prochainsParJour<T extends ChantierControle>(
  rows: T[],
  ref: Date = new Date(),
  jours = 7,
): { jour: string; items: T[] }[] {
  const maintenant = ref.getTime();
  const fin = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() + jours).getTime();
  const groupes = new Map<string, T[]>();
  rows
    .filter((r) => {
      const t = new Date(r.date_debut).getTime();
      return r.statut !== "annule" && !estTermineControle(r) && t >= maintenant - 30 * 60e3 && t < fin;
    })
    .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime())
    .forEach((r) => {
      const c = cleJour(r.date_debut);
      groupes.set(c, [...(groupes.get(c) ?? []), r]);
    });
  return [...groupes.entries()].map(([jour, items]) => ({ jour, items }));
}

/** Kilomètres planifiés du jour (allers enregistrés). */
export function kmDuJour<T extends ChantierControle>(rows: T[]): number {
  return Math.round(rows.reduce((t, r) => t + Number(r.distance_km ?? 0), 0));
}

/** Motif enregistré dans le dossier ; une pause simple peut ne pas avoir de note. */
export function motifIncidentControle(r: ChantierControle): string | null {
  if (r.statut !== 'en_pause' && !r.probleme) return null;
  return r.probleme_note?.trim() || r.echec_motif?.trim() || 'Motif non renseigné — à préciser avec l’équipe.';
}

export type ConsultationControle = { titre: string; type: 'tous' | 'termines' | 'restants' | 'alertes' | 'pauses' | 'categorie' | 'equipe' | 'operateur' | 'chantier'; valeur?: string };
/** Les dossiers ouverts par un indicateur restent exactement dans sa période et sa règle de comptage. */
export function dossiersControle<T extends ChantierControle>(rows: T[], choix: ConsultationControle, nomsActifs: string[] = []) {
  const noms = construireCarteNomsEquipe([...nomsActifs,...rows.map(r=>r.technicien)]);
  return rows.filter(r=>{
    if(choix.type==='termines') return estTermineControle(r);
    if(choix.type==='restants') return !estTermineControle(r);
    if(choix.type==='alertes') return Boolean(r.probleme);
    if(choix.type==='pauses') return r.statut==='en_pause';
    if(choix.type==='categorie') return categoriePlanning(r)===choix.valeur;
    if(choix.type==='equipe') return cleNomEquipe(nomEquipeUnifie(r.technicien,noms))===cleNomEquipe(choix.valeur??'');
    if(choix.type==='operateur') return operateurTerrain((r.reseau_client??r.partenaire??'').trim())===choix.valeur;
    if(choix.type==='chantier') return r.id===choix.valeur;
    return true;
  });
}
