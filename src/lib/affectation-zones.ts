/** Presentation-only grouping: never changes appointment dates or assignment. */
export function zoneChantier(cpVille: string | null): string {
  const cp = cpVille?.match(/\b(\d{5})\b/)?.[1];
  if (!cp) return 'sans-zone';
  return cp.startsWith('97') || cp.startsWith('98') ? cp.slice(0, 3) : cp.slice(0, 2);
}

export function villeChantier(cpVille: string | null): string {
  return (cpVille ?? '').replace(/\b\d{5}\b/, '').replace(/^[\s,–-]+/, '').trim() || 'Ville à préciser';
}

export function lienInvitationMission(token: string): string {
  return `https://irvetechnologie.fr/mission/${encodeURIComponent(token)}`;
}