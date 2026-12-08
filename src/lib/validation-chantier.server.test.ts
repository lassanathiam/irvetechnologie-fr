import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { annulerValidation } from './validation-chantier.server';
function base() {
  const r: Record<string, unknown> = { id: 'r', statut: 'termine', termine_at: '2026-12-08T08:00:00Z', chantier_valide: true, statut_facturation: 'a_facturer', paye_at: null, updated_at: 'v1', mission_technicien_id: 'tech', archive: false, demarre_at: '2026-12-08T07:00:00Z', temps_travail_secondes: 3600, retour_observations: 'Conserver' };
  const tables: Record<string, Record<string, unknown>[]> = { rendezvous: [r], attachement_items: [], attachements_travaux: [] };
  let changement: (() => void) | null = null;
  let panne: string | null = null;
  const db = { from(table: string) {
    const filtres: ((row: Record<string, unknown>) => boolean)[] = [];
    let patch: Record<string, unknown> | null = null;
    const resultat = () => {
      if (patch) changement?.();
      const rows = (tables[table] ?? []).filter(row => filtres.every(f => f(row)));
      if (patch && !panne) rows.forEach(row => Object.assign(row, patch));
      return { data: rows, error: panne === table ? { message: 'indisponible' } : null };
    };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => { filtres.push(row => row[k] === v); return q; },
      is: (k: string, v: unknown) => { filtres.push(row => row[k] === v); return q; },
      in: (k: string, vs: unknown[]) => { filtres.push(row => vs.includes(row[k])); return q; },
      update: (v: Record<string, unknown>) => { patch = v; return q; },
      maybeSingle: async () => { const res = resultat(); return { ...res, data: res.data[0] ?? null }; },
      then: (resolve: (v: ReturnType<typeof resultat>) => unknown) => Promise.resolve(resultat()).then(resolve),
    };
    return q;
  } } as unknown as SupabaseClient<Database>;
  return { db, r, tables, changer: (f: () => void) => { changement = f; }, panne: (t: string) => { panne = t; } };
}
it('annule la clôture en conservant temps, observations et facturation', async () => {
  const b = base(); await annulerValidation(b.db, 'r', 'tech');
  expect(b.r['statut']).toBe('en_cours'); expect(b.r['chantier_valide']).toBe(false); expect(b.r['termine_at']).toBeNull();
  expect(b.r['temps_travail_secondes']).toBe(3600); expect(b.r['retour_observations']).toBe('Conserver'); expect(b.r['statut_facturation']).toBe('a_facturer');
});
it('refuse un autre technicien', async () => {
  const b = base(); expect(await annulerValidation(b.db, 'r', 'autre').then(() => '', (e: Error) => e.message)).toContain('inaccessible');
  expect(b.r['chantier_valide']).toBe(true);
});
it('protège une facture liée au chantier par une ligne hebdomadaire', async () => {
  const b = base(); b.tables['attachement_items'] = [{ rendezvous_id: 'r', attachement_id: 'a' }]; b.tables['attachements_travaux'] = [{ id: 'a', rendezvous_id: 'autre', facture_id: 'f', statut: 'facture' }];
  expect(await annulerValidation(b.db, 'r', 'tech').then(() => '', (e: Error) => e.message)).toContain('facturé'); expect(b.r['chantier_valide']).toBe(true);
});
it('protège une facture liée directement au chantier', async () => {
  const b = base(); b.tables['attachements_travaux'] = [{ id: 'a', rendezvous_id: 'r', facture_id: 'f', statut: 'facture' }];
  expect(await annulerValidation(b.db, 'r').then(() => '', (e: Error) => e.message)).toContain('facturé');
});
it('refuse si le contrôle de facturation échoue', async () => {
  const b = base(); b.panne('attachement_items'); expect(await annulerValidation(b.db, 'r').then(() => '', (e: Error) => e.message)).toContain('impossible'); expect(b.r['chantier_valide']).toBe(true);
});
it('ne remplace pas une modification concurrente', async () => {
  const b = base(); b.changer(() => { b.r['updated_at'] = 'v2'; }); expect(await annulerValidation(b.db, 'r', 'tech').then(() => '', (e: Error) => e.message)).toContain('changé'); expect(b.r['chantier_valide']).toBe(true);
});
