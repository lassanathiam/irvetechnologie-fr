export type RdvTournee = {
  id: string;
  client_nom: string;
  adresse?: string | null;
  cp_ville?: string | null;
  date_debut: string;
  date_a_confirmer?: boolean | null;
  statut?: string | null;
  technicien?: string | null;
  demarre_at?: string | null;
  termine_at?: string | null;
  lat?: number | null;
  lng?: number | null;
  tournee_id?: string | null;
  tournee_ordre?: number | null;
};

export type PositionGps = { lat: number; lng: number };

const STATUTS_CLOS = new Set(["termine", "realise", "annule"]);

function jourLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Distance haversine en km entre deux coordonnées GPS. */
export function distanceGpsKm(a: PositionGps, b: PositionGps): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Estimation prudente de trajet routier (distance + temps approximatif). */
export function estimerTrajetApproximatif(
  depart: PositionGps | null | undefined,
  arrivee: PositionGps | null | undefined,
): { km: number; minutes: number } | null {
  if (!depart || !arrivee) return null;
  const direct = distanceGpsKm(depart, arrivee);
  const km = Math.max(1, Math.round(direct * 1.25));
  const minutes = Math.max(5, Math.round((km / 65) * 60));
  return { km, minutes };
}

/**
 * Trouve le prochain chantier à ouvrir automatiquement après la clôture d'un chantier :
 * 1. Priorité à l'étape suivante de la même tournée enregistrée (`tournee_id` + `tournee_ordre`).
 * 2. Sinon, prochain chantier non terminé du même jour (même technicien si renseigné).
 */
export function prochainChantierTournee<T extends RdvTournee>(
  rows: readonly T[],
  rdvCloture: RdvTournee,
  positionActuelle?: PositionGps | null,
): {
  suivant: T;
  trajet: { km: number; minutes: number } | null;
  depuisTournee: boolean;
} | null {
  const estOuvert = (r: T) =>
    r.id !== rdvCloture.id &&
    !r.termine_at &&
    !STATUTS_CLOS.has(r.statut ?? "");

  let suivant: T | null = null;
  let depuisTournee = false;

  if (rdvCloture.tournee_id) {
    const ordreCourant = rdvCloture.tournee_ordre ?? 0;
    const candidats = rows
      .filter(
        (r) =>
          estOuvert(r) &&
          r.tournee_id === rdvCloture.tournee_id &&
          (r.tournee_ordre ?? 0) > ordreCourant,
      )
      .sort((a, b) => (a.tournee_ordre ?? 0) - (b.tournee_ordre ?? 0));
    suivant = candidats[0] ?? null;
    if (suivant) depuisTournee = true;
  }

  if (!suivant) {
    const dateCloture = new Date(rdvCloture.date_debut);
    if (!Number.isNaN(dateCloture.getTime())) {
      const jour = jourLocal(dateCloture);
      const candidats = rows
        .filter((r) => {
          if (!estOuvert(r) || r.date_a_confirmer) return false;
          const d = new Date(r.date_debut);
          if (Number.isNaN(d.getTime()) || jourLocal(d) !== jour) return false;
          if (rdvCloture.technicien && r.technicien && r.technicien !== rdvCloture.technicien) {
            return false;
          }
          return true;
        })
        .sort((a, b) => new Date(a.date_debut).getTime() - new Date(b.date_debut).getTime());
      suivant = candidats[0] ?? null;
    }
  }

  if (!suivant) return null;

  const depart: PositionGps | null =
    positionActuelle ??
    (rdvCloture.lat != null && rdvCloture.lng != null
      ? { lat: rdvCloture.lat, lng: rdvCloture.lng }
      : null);
  const arrivee: PositionGps | null =
    suivant.lat != null && suivant.lng != null
      ? { lat: suivant.lat, lng: suivant.lng }
      : null;

  return {
    suivant,
    trajet: estimerTrajetApproximatif(depart, arrivee),
    depuisTournee,
  };
}

/**
 * Détecte si un chantier prévu aujourd'hui commence à être en retard
 * (au moins `seuilMinutes` après l'heure prévue, sans avoir démarré).
 */
export function detecterRetardChantier(
  rdv: RdvTournee,
  maintenant: Date = new Date(),
  seuilMinutes = 15,
): { minutesRetard: number } | null {
  if (
    rdv.date_a_confirmer ||
    rdv.demarre_at ||
    rdv.termine_at ||
    STATUTS_CLOS.has(rdv.statut ?? "") ||
    rdv.statut === "en_pause"
  ) {
    return null;
  }
  const debut = new Date(rdv.date_debut);
  if (Number.isNaN(debut.getTime())) return null;
  if (jourLocal(debut) !== jourLocal(maintenant)) return null;
  const diffMin = Math.floor((maintenant.getTime() - debut.getTime()) / 60_000);
  if (diffMin < seuilMinutes) return null;
  return { minutesRetard: diffMin };
}