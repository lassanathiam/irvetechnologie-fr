import { nomReseauClient } from "./reseau-client";

export const OPERATEURS_TERRAIN = ["TotalEnergies", "BUMP", "Freshmile", "Mobilize", "TIME2PLUG", "CAP BORNES", "50FIVE", "DKV", "AMARA"] as const;

export function texteTerrain(value: unknown): string {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function operateurTerrain(value: unknown): string {
  const nom = nomReseauClient(value);
  const cle = texteTerrain(nom).replace(/[^a-z0-9]/g, "");
  if (cle.startsWith("total")) return "TotalEnergies";
  if (cle === "capbornes" || cle === "capborne") return "CAP BORNES";
  if (cle === "time2plug" || cle === "timetoplug") return "TIME2PLUG";
  if (cle === "freshline" || cle === "freshmile") return "Freshmile";
  return OPERATEURS_TERRAIN.find((o) => texteTerrain(o).replace(/[^a-z0-9]/g, "") === cle) ?? String(value ?? "");
}

export function partiellementRealise(r: { statut: string; demarre_at?: string | null; termine_at?: string | null; probleme?: boolean | null }): boolean {
  return !r.termine_at && !["annule", "termine", "realise"].includes(r.statut) && (r.statut === "en_pause" || Boolean(r.demarre_at) || Boolean(r.probleme));
}

export function minutesTravaillees(r: { temps_travail_secondes?: number | null; travail_repris_at?: string | null; temps_suivi_depuis?: string | null; demarre_at?: string | null; termine_at?: string | null }, instant = Date.now()): number | null {
  if (r.temps_suivi_depuis) {
    // Une durée ancienne non mesurée reste inconnue, plutôt que d'inventer des heures.
    if (r.temps_travail_secondes == null) return null;
    if (r.demarre_at && Date.parse(r.demarre_at) + 1000 < Date.parse(r.temps_suivi_depuis)) return null;
    const actif = r.travail_repris_at ? Math.max(0, (Math.min(instant, r.termine_at ? Date.parse(r.termine_at) : instant) - Date.parse(r.travail_repris_at)) / 1000) : 0;
    return Math.max(0, Math.round((r.temps_travail_secondes + actif) / 60));
  }
  if (!r.demarre_at || !r.termine_at) return null;
  const duree = (Date.parse(r.termine_at) - Date.parse(r.demarre_at)) / 60000;
  return duree >= 0 && duree <= 1440 ? Math.round(duree) : null;
}