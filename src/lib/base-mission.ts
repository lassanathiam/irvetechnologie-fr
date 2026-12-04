export function baseMission(tech: { base_adresse: string | null; base_lat: number | null; base_lng: number | null }) {
  if (!tech.base_adresse || tech.base_lat == null || tech.base_lng == null || !Number.isFinite(tech.base_lat) || !Number.isFinite(tech.base_lng)) return null;
  return { adresse: tech.base_adresse, lat: tech.base_lat, lng: tech.base_lng };
}