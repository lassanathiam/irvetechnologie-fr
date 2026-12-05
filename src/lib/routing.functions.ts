/**
 * Itinéraires routiers réels (réseau routier OSRM / OpenStreetMap).
 * Remplace les estimations à vol d'oiseau : distances, durées et tracés réels.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { BASE, haversineKm } from "@/lib/geo";

const OSRM = "https://router.project-osrm.org";

const point = z.object({
  id: z.string(),
  lat: z.number(),
  lng: z.number(),
  label: z.string().max(160).optional(),
  sub: z.string().max(160).nullable().optional(),
});

export type RoutePoint = z.infer<typeof point>;

export type Itineraire = {
  km: number;
  minutes: number;
  /** Tracé réel [lat, lng] prêt pour Leaflet. */
  coords: [number, number][];
  /** true si le réseau routier n'a pas répondu (aucun calcul à vol d'oiseau). */
  estime: boolean;
  /** Trajet en évitant les péages (null si indisponible). */
  sansPeage: { km: number; minutes: number; coords: [number, number][] } | null;
  /** Kilomètres sur autoroute à péage du trajet principal. */
  kmPeage: number;
  /** Prix estimé des péages (véhicule léger, classe 1), en euros TTC. */
  prixPeage: number;
};

/** Tarif moyen des autoroutes françaises, classe 1 (véhicule léger / utilitaire < 2 m). */
const TARIF_PEAGE_EUR_KM = 0.115;

type OsrmStep = { distance: number; intersections?: { classes?: string[] }[] };
const kmSurPeage = (legs: { steps?: OsrmStep[] }[] | undefined) =>
  (legs ?? []).reduce(
    (sum, l) =>
      sum +
      (l.steps ?? []).reduce(
        (s2, st) => s2 + (st.intersections?.some((i) => i.classes?.includes("toll")) ? st.distance : 0),
        0,
      ),
    0,
  ) / 1000;

const lonlat = (p: { lat: number; lng: number }) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`;

async function osrm(path: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${OSRM}${path}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as Record<string, unknown>;
    return json["code"] === "Ok" ? json : null;
  } catch {
    return null;
  }
}

const toCoords = (geometry: unknown): [number, number][] => {
  const c = (geometry as { coordinates?: [number, number][] } | undefined)?.coordinates ?? [];
  return c.map(([lng, lat]) => [lat, lng] as [number, number]);
};

const baseSchema = z
  .object({ lat: z.number(), lng: z.number() })
  .optional()
  .nullable();

/** Décode une polyline Valhalla (précision 6) en [lat, lng]. */
function decodePolyline6(str: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0, result = 0, b: number;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}

type ValhallaTrip = {
  summary: { length: number; time: number };
  legs: { shape: string; maneuvers: { length: number; toll?: boolean }[] }[];
};

/** Itinéraire Valhalla (OpenStreetMap), qui distingue les tronçons à péage. */
async function valhalla(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  sansPeage: boolean,
): Promise<ValhallaTrip | null> {
  try {
    const res = await fetch("https://valhalla1.openstreetmap.de/route", {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        locations: [
          { lat: from.lat, lon: from.lng },
          { lat: to.lat, lon: to.lng },
        ],
        costing: "auto",
        costing_options: { auto: sansPeage ? { use_tolls: 0, exclude_tolls: true } : { use_tolls: 1 } },
        units: "kilometers",
        directions_options: { units: "kilometers" },
      }),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { trip?: ValhallaTrip };
    return j.trip ?? null;
  } catch {
    return null;
  }
}

const coordsTrip = (t: ValhallaTrip) => t.legs.flatMap((l) => decodePolyline6(l.shape));

/**
 * Valhalla sous-estime fortement les vitesses sur routes nationales/départementales.
 * On recalcule la durée du trajet sans péage avec OSRM en suivant le même tracé
 * (8 points de passage), ce qui se rapproche davantage des GPS du marché.
 */
async function dureeOsrmSurTrace(coords: [number, number][]): Promise<number | null> {
  if (coords.length < 2) return null;
  const n = 8;
  const pts = Array.from({ length: n }, (_, i) => coords[Math.round((i * (coords.length - 1)) / (n - 1))]!);
  const json = await osrm(`/route/v1/driving/${pts.map(([lat, lng]) => lonlat({ lat, lng })).join(";")}?overview=false`);
  const r = (json?.["routes"] as { duration: number }[] | undefined)?.[0];
  return r ? Math.round(r.duration / 60) : null;
}

/** Itinéraire routier réel (avec et sans péage) entre le départ du technicien et un chantier. */
export const itineraireDepuisBase = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ lat: z.number(), lng: z.number(), base: baseSchema }).parse(d),
  )
  .handler(async ({ data }): Promise<Itineraire> => {
    const from = data.base ?? BASE;
    const [avec, sans] = await Promise.all([valhalla(from, data, false), valhalla(from, data, true)]);
    if (!avec) {
      // Repli : réseau OSRM (sans détail des péages). Jamais de ligne à vol d'oiseau.
      const json = await osrm(`/route/v1/driving/${lonlat(from)};${lonlat(data)}?overview=full&geometries=geojson`);
      const route = (json?.["routes"] as { distance: number; duration: number; geometry: unknown }[] | undefined)?.[0];
      if (!route) return { km: 0, minutes: 0, coords: [], estime: true, sansPeage: null, kmPeage: 0, prixPeage: 0 };
      return {
        km: Math.round(route.distance / 100) / 10,
        minutes: Math.round(route.duration / 60),
        coords: toCoords(route.geometry),
        estime: false,
        sansPeage: null,
        kmPeage: 0,
        prixPeage: 0,
      };
    }
    const kmPeage = Math.round(
      avec.legs.reduce((s2, l) => s2 + l.maneuvers.reduce((s3, m) => s3 + (m.toll ? m.length : 0), 0), 0),
    );
    const coordsSans = sans ? coordsTrip(sans) : [];
    const minutesSansOsrm = sans ? await dureeOsrmSurTrace(coordsSans) : null;
    const minutesSans = sans ? Math.min(Math.round(sans.summary.time / 60), minutesSansOsrm ?? Infinity) : 0;
    const diff = sans && Math.abs(sans.summary.time - avec.summary.time) > 60;
    return {
      km: Math.round(avec.summary.length * 10) / 10,
      minutes: Math.round(avec.summary.time / 60),
      coords: coordsTrip(avec),
      estime: false,
      kmPeage,
      prixPeage: Math.round(kmPeage * TARIF_PEAGE_EUR_KM * 10) / 10,
      sansPeage:
        kmPeage > 0 && sans && diff
          ? {
              km: Math.round(sans.summary.length * 10) / 10,
              minutes: minutesSans,
              coords: coordsSans,
            }
          : null,
    };
  });

export type TourneeReelle = {
  etapes: { id: string; ordre: number; km: number; minutes: number; label: string; sub?: string | null }[];
  kmTotal: number;
  minutes: number;
  /** Km cumulés si chaque chantier était fait en aller-retour depuis la base. */
  kmSepares: number;
  coords: [number, number][];
  estime: boolean;
};

/**
 * Tournée optimisée sur le réseau routier réel (boucle depuis la base, retour base).
 * Repli sur une heuristique plus proche voisin si le service de calcul est indisponible.
 */
export const tourneeReelle = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ stops: z.array(point).max(12), base: baseSchema }).parse(d))
  .handler(async ({ data }): Promise<TourneeReelle> => {
    const stops = data.stops;
    const from = data.base ?? BASE;
    if (!stops.length)
      return { etapes: [], kmTotal: 0, minutes: 0, kmSepares: 0, coords: [], estime: false };

    const coordsParam = [from, ...stops].map(lonlat).join(";");
    const json =
      stops.length > 1
        ? await osrm(
            `/trip/v1/driving/${coordsParam}?source=first&roundtrip=true&overview=full&geometries=geojson`,
          )
        : await osrm(
            `/route/v1/driving/${coordsParam};${lonlat(from)}?overview=full&geometries=geojson`,
          );

    const trip = (json?.["trips"] ?? json?.["routes"]) as
      | { distance: number; duration: number; geometry: unknown; legs: { distance: number; duration: number }[] }[]
      | undefined;
    const t = trip?.[0];

    const kmSepares = Math.round(
      stops.reduce((sum, s) => sum + haversineKm(from, s) * 1.18 * 2, 0),
    );

    if (!t) {
      // Repli : plus proche voisin à vol d'oiseau majoré du facteur routier.
      const restants = [...stops];
      let cur: { lat: number; lng: number } = from;
      let kmTotal = 0;
      const etapes: TourneeReelle["etapes"] = [];
      while (restants.length) {
        let bi = 0;
        let bk = Infinity;
        restants.forEach((s, i) => {
          const k = haversineKm(cur, s);
          if (k < bk) {
            bk = k;
            bi = i;
          }
        });
        const s = restants.splice(bi, 1)[0]!;
        const km = Math.round(bk * 1.18);
        kmTotal += km;
        etapes.push({
          id: s.id,
          ordre: etapes.length + 1,
          km,
          minutes: Math.round((km / 80) * 60),
          label: s.label ?? "",
          sub: s.sub ?? null,
        });
        cur = s;
      }
      kmTotal += Math.round(haversineKm(cur, from) * 1.18);
      return {
        etapes,
        kmTotal,
        minutes: Math.round((kmTotal / 80) * 60),
        kmSepares,
        coords: [[from.lat, from.lng], ...etapes.map((e) => {
          const s = stops.find((x) => x.id === e.id)!;
          return [s.lat, s.lng] as [number, number];
        }), [from.lat, from.lng]],
        estime: true,
      };
    }

    // Ordre de passage renvoyé par le service (waypoint_index dans l'ordre du trajet).
    const waypoints = (json?.["waypoints"] as { waypoint_index: number }[] | undefined) ?? [];
    const ordonne = stops
      .map((s, i) => ({ s, wi: waypoints[i + 1]?.waypoint_index ?? i + 1 }))
      .sort((a, b) => a.wi - b.wi)
      .map((x) => x.s);

    const legs = t.legs ?? [];
    const etapes = ordonne.map((s, i) => ({
      id: s.id,
      ordre: i + 1,
      km: Math.round((legs[i]?.distance ?? 0) / 100) / 10,
      minutes: Math.round((legs[i]?.duration ?? 0) / 60),
      label: s.label ?? "",
      sub: s.sub ?? null,
    }));

    return {
      etapes,
      kmTotal: Math.round(t.distance / 1000),
      minutes: Math.round(t.duration / 60),
      kmSepares,
      coords: toCoords(t.geometry),
      estime: false,
    };
  });

export type ComparaisonDeuxChantiers = {
  /** Départ technicien → chantier A. */
  aller: { km: number; minutes: number };
  /** Chantier A → chantier B (la distance « d'un point à l'autre »). */
  entre: { km: number; minutes: number; coords: [number, number][] };
  /** Chantier B → retour au départ. */
  retour: { km: number; minutes: number };
  /** Total si on enchaîne les deux chantiers dans la même journée. */
  kmEnsemble: number;
  minutesEnsemble: number;
  /** Total si on fait deux allers-retours séparés (deux journées). */
  kmSepares: number;
  minutesSepares: number;
  /** true si la route entre les deux chantiers est trop longue pour la même journée. */
  nuiteeConseillee: boolean;
  estime: boolean;
};

/**
 * Calcule un tronçon routier réel (OSRM puis repli Valhalla).
 * Aucun calcul ni tracé à vol d'oiseau : retourne null si le réseau routier ne répond pas.
 */
async function tronconRoutierReel(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): Promise<{ km: number; minutes: number; coords: [number, number][] } | null> {
  const json = await osrm(
    `/route/v1/driving/${lonlat(from)};${lonlat(to)}?overview=full&geometries=geojson`,
  );
  const route = (
    json?.["routes"] as { distance: number; duration: number; geometry: unknown }[] | undefined
  )?.[0];
  if (route) {
    return {
      km: Math.round(route.distance / 100) / 10,
      minutes: Math.round(route.duration / 60),
      coords: toCoords(route.geometry),
    };
  }
  const v = await valhalla(from, to, false);
  if (v) {
    return {
      km: Math.round(v.summary.length * 10) / 10,
      minutes: Math.round(v.summary.time / 60),
      coords: coordsTrip(v),
    };
  }
  return null;
}

export type TrajetEntrePoints = {
  km: number;
  minutes: number;
  coords: [number, number][];
  indisponible: boolean;
  kmPeage?: number;
  prixPeage?: number;
  sansPeage?: { km: number; minutes: number } | null;
};

/** Itinéraire routier réel entre deux chantiers (jamais à vol d'oiseau). */
export const trajetEntreDeuxPoints = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        from: z.object({ lat: z.number(), lng: z.number() }),
        to: z.object({ lat: z.number(), lng: z.number() }),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<TrajetEntrePoints> => {
    const [avec, sans] = await Promise.all([valhalla(data.from, data.to, false), valhalla(data.from, data.to, true)]);
    if (!avec) {
      const res = await tronconRoutierReel(data.from, data.to);
      if (!res) return { km: 0, minutes: 0, coords: [], indisponible: true };
      return { ...res, indisponible: false, kmPeage: 0, prixPeage: 0, sansPeage: null };
    }
    const kmPeage = Math.round(
      avec.legs.reduce((s, l) => s + l.maneuvers.filter((m) => m.toll).reduce((a, m) => a + m.length, 0), 0) * 10,
    ) / 10;
    return {
      km: Math.round(avec.summary.length * 10) / 10,
      minutes: Math.round(avec.summary.time / 60),
      coords: coordsTrip(avec),
      indisponible: false,
      kmPeage,
      prixPeage: Math.round(kmPeage * TARIF_PEAGE_EUR_KM * 10) / 10,
      sansPeage: sans
        ? { km: Math.round(sans.summary.length * 10) / 10, minutes: Math.round(sans.summary.time / 60) }
        : null,
    };
  });

export type TronconEnchaine = {
  fromId: string;
  toId: string;
  km: number;
  minutes: number;
  coords: [number, number][];
  indisponible: boolean;
};

export type ItineraireEnchaine = {
  /** Départ technicien → chantier 1 (itinéraire d'arrivée). */
  arrivee: { km: number; minutes: number; coords: [number, number][]; indisponible: boolean };
  /** Tronçons successifs : chantier 1 → chantier 2, chantier 2 → chantier 3, etc. */
  troncons: TronconEnchaine[];
  /** Dernier chantier → retour au départ. */
  retour: { km: number; minutes: number; indisponible: boolean };
  kmEnsemble: number;
  minutesEnsemble: number;
  kmSepares: number;
  minutesSepares: number;
  nuiteeConseillee: boolean;
  indisponible: boolean;
};

/**
 * Itinéraire enchaîné dans l'ordre exact choisi par l'utilisateur :
 * Départ → Chantier 1 → Chantier 2 → … → Retour départ.
 * 100 % réseau routier réel (jamais à vol d'oiseau).
 */
export const itineraireEnchaine = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        stops: z.array(z.object({ id: z.string(), lat: z.number(), lng: z.number() })).min(1).max(6),
        base: baseSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<ItineraireEnchaine> => {
    const from = data.base ?? BASE;
    const stops = data.stops;
    const premier = stops[0]!;
    const dernier = stops[stops.length - 1]!;

    const [arriveeRes, retourRes, tronconsRes, allersRes] = await Promise.all([
      tronconRoutierReel(from, premier),
      tronconRoutierReel(dernier, from),
      Promise.all(
        stops.slice(0, -1).map(async (s, i) => {
          const next = stops[i + 1]!;
          const r = await tronconRoutierReel(s, next);
          return {
            fromId: s.id,
            toId: next.id,
            km: r?.km ?? 0,
            minutes: r?.minutes ?? 0,
            coords: r?.coords ?? [],
            indisponible: !r,
          };
        }),
      ),
      Promise.all(stops.slice(1).map((s) => tronconRoutierReel(from, s))),
    ]);

    const indisponible = !arriveeRes || !retourRes || tronconsRes.some((t) => t.indisponible);
    const kmTroncons = tronconsRes.reduce((s, t) => s + t.km, 0);
    const minTroncons = tronconsRes.reduce((s, t) => s + t.minutes, 0);
    const kmEnsemble = Math.round(((arriveeRes?.km ?? 0) + kmTroncons + (retourRes?.km ?? 0)) * 10) / 10;
    const minutesEnsemble = (arriveeRes?.minutes ?? 0) + minTroncons + (retourRes?.minutes ?? 0);

    const kmSepares = Math.round(
      ((arriveeRes?.km ?? 0) * 2 + allersRes.reduce((s, r) => s + (r?.km ?? 0) * 2, 0)) * 10,
    ) / 10;
    const minutesSepares =
      (arriveeRes?.minutes ?? 0) * 2 + allersRes.reduce((s, r) => s + (r?.minutes ?? 0) * 2, 0);

    return {
      arrivee: {
        km: arriveeRes?.km ?? 0,
        minutes: arriveeRes?.minutes ?? 0,
        coords: arriveeRes?.coords ?? [],
        indisponible: !arriveeRes,
      },
      troncons: tronconsRes,
      retour: {
        km: retourRes?.km ?? 0,
        minutes: retourRes?.minutes ?? 0,
        indisponible: !retourRes,
      },
      kmEnsemble,
      minutesEnsemble,
      kmSepares,
      minutesSepares,
      nuiteeConseillee: !indisponible && (minutesEnsemble > 300 || kmTroncons > 180),
      indisponible,
    };
  });

/** Compare « enchaîner deux chantiers le même jour » et « deux déplacements séparés ». */
export const comparerDeuxChantiers = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        a: z.object({ lat: z.number(), lng: z.number() }),
        b: z.object({ lat: z.number(), lng: z.number() }),
        base: baseSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<ComparaisonDeuxChantiers> => {
    const from = data.base ?? BASE;
    const leg = async (
      p: { lat: number; lng: number },
      q: { lat: number; lng: number },
    ): Promise<{ km: number; minutes: number; coords: [number, number][]; estime: boolean }> => {
      const json = await osrm(
        `/route/v1/driving/${lonlat(p)};${lonlat(q)}?overview=full&geometries=geojson`,
      );
      const route = (
        json?.["routes"] as { distance: number; duration: number; geometry: unknown }[] | undefined
      )?.[0];
      if (!route) {
        const km = Math.round(haversineKm(p, q) * 1.18);
        return {
          km,
          minutes: Math.round((km / 80) * 60),
          coords: [
            [p.lat, p.lng],
            [q.lat, q.lng],
          ],
          estime: true,
        };
      }
      return {
        km: Math.round(route.distance / 100) / 10,
        minutes: Math.round(route.duration / 60),
        coords: toCoords(route.geometry),
        estime: false,
      };
    };

    const [aller, entre, retour] = await Promise.all([
      leg(from, data.a),
      leg(data.a, data.b),
      leg(data.b, from),
    ]);

    const kmEnsemble = Math.round((aller.km + entre.km + retour.km) * 10) / 10;
    const minutesEnsemble = aller.minutes + entre.minutes + retour.minutes;
    const kmSepares = Math.round((aller.km * 2 + retour.km * 2) * 10) / 10;
    const minutesSepares = (aller.minutes + retour.minutes) * 2;

    return {
      aller: { km: aller.km, minutes: aller.minutes },
      entre: { km: entre.km, minutes: entre.minutes, coords: entre.coords },
      retour: { km: retour.km, minutes: retour.minutes },
      kmEnsemble,
      minutesEnsemble,
      kmSepares,
      minutesSepares,
      // Au-delà d'environ 8 h de route sur la journée, mieux vaut dormir sur place.
      nuiteeConseillee: minutesEnsemble > 300 || entre.km > 180,
      estime: aller.estime || entre.estime || retour.estime,
    };
  });
