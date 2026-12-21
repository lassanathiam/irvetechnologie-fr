import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { annulerDemarrage } from './demarrage-chantier.server';

function base() {
  const r: Record<string, unknown> = { id: 'r', mission_technicien_id: 'tech', statut: 'en_cours', demarre_at: '2026-12-05T09:00:00Z', termine_at: null, temps_travail_secondes: 0, probleme: false, retour_observations: 'Conserver', facture_id: 'f', metrage_reel_m: 22 };
  let patch: Record<string, unknown> | null = null;
  let avantEcriture: (() => void) | null = null;
  const db = { from() {
    const filtres: [string, unknown][] = [];
    let modification = false;
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { filtres.push([k, v]); return q; },
      is: (k: string, v: unknown) => { filtres.push([k, v]); return q; },
      update: (v: Record<string, unknown>) => { patch = v; modification = true; return q; },
      maybeSingle: async () => {
        if (modification) avantEcriture?.();
        if (!filtres.every(([k, v]) => r[k] === v)) return { data: null, error: null };
        if (modification && patch) Object.assign(r, patch);
        return { data: { ...r }, error: null };
      },
    };
    return q;
  } } as unknown as SupabaseClient<Database>;
  return { db, r, patch: () => patch, changement: (f: () => void) => { avantEcriture = f; } };
}
it('annule sans toucher aux mesures, observations ni facturation', async () => {
  const b = base(); await annulerDemarrage(b.db, 'r', 'tech');
  expect(b.patch()).toEqual({ demarre_at: null, statut: 'confirme', demarrage_tardif_motif: null });
  expect(b.r['metrage_reel_m']).toBe(22);
  expect(b.r['retour_observations']).toBe('Conserver');
  expect(b.r['facture_id']).toBe('f');
});
it('refuse un autre technicien', async () => {
  const b = base(); const erreur = await annulerDemarrage(b.db, 'r', 'autre').then(() => '', (e: Error) => e.message);
  expect(erreur).toContain('inaccessible');
  expect(b.patch()).toBeNull();
});
it('refuse une reprise avec du temps déjà travaillé', async () => {
  const b = base(); b.r['temps_travail_secondes'] = 3600;
  const erreur = await annulerDemarrage(b.db, 'r').then(() => '', (e: Error) => e.message);
  expect(erreur).toContain('pause');
  expect(b.patch()).toBeNull();
});
it('une pause concurrente ne peut pas être écrasée par l’annulation', async () => {
  const b = base(); b.changement(() => { b.r['statut'] = 'en_pause'; b.r['temps_travail_secondes'] = 120; });
  const erreur = await annulerDemarrage(b.db, 'r', 'tech').then(() => '', (e: Error) => e.message);
  expect(erreur).toContain('changé');
  expect(b.r['statut']).toBe('en_pause');
  expect(b.r['temps_travail_secondes']).toBe(120);
});