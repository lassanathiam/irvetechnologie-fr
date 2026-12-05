/** Palette stable, partagée par les icônes de départ et les chantiers. */
export function couleurTechnicien(nom?: string | null): string {
  const cle = (nom ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().split(/\s+/)[0] ?? '';
  if (!cle) return '#94a3b8';
  if (cle.includes('lassana')) return '#facc15';
  if (cle.includes('altaj')) return '#38bdf8';
  const palette = ['#fb923c', '#a78bfa', '#f472b6', '#34d399', '#2dd4bf', '#818cf8'];
  let hash = 0;
  for (const lettre of cle) hash = (hash * 31 + lettre.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length] ?? '#fb923c';
}
