import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { documentsDuPartenaire } from './partenaire-documents.server';

function baseEssai(attachements: Record<string, unknown>[]) {
  const lecturesFactures: string[][] = [];
  const donnees: Record<string, Record<string, unknown>[]> = {
    donneurs_ordre: [{ nom: 'ENSIO', raison_sociale: 'ENSIO SAS' }],
    attachements_travaux: attachements,
    factures: [
      { id: 'f-autorisee', numero: 'F-ESSAI', statut: 'payee', paid_at: '2026-12-05', depose_at: null, date_echeance: null },
      { id: 'f-privee', numero: 'FACTURE AUTRE PARTENAIRE', statut: 'validee', paid_at: null, depose_at: null, date_echeance: null },
    ],
    attachement_items: [], rendezvous: [],
  };
  const db = { from(table: string) {
    let lignes = donnees[table] ?? [];
    const q = {
      select: (_champs: string) => q,
      eq: (_champ: string, _v: unknown) => q,
      not: (_champ: string, _op: string, _v: unknown) => q,
      neq: (_champ: string, _v: unknown) => q,
      order: (_champ: string, _options: unknown) => q,
      limit: (_n: number) => q,
      in: (champ: string, ids: string[]) => {
        if (table === 'factures') lecturesFactures.push(ids);
        lignes = lignes.filter(r => ids.includes(String(r[champ])));
        return q;
      },
      then: (resolve: (v: { data: Record<string, unknown>[]; error: null }) => unknown) => Promise.resolve(resolve({ data: lignes, error: null })),
    };
    return q;
  } } as unknown as SupabaseClient;
  return { db, lecturesFactures };
}
const document = { id: 'a-autorise', client_nom: 'ENSIO', created_by: 'equipe', sent_at: '2026-12-05', statut: 'facture', facture_id: 'f-autorisee', rendezvous_id: null };
it('lit le suivi des seules factures liées aux documents autorisés du partenaire', async () => {
  const { db, lecturesFactures } = baseEssai([document, { ...document, id: 'a-prive', client_nom: 'AUTRE CLIENT', facture_id: 'f-privee' }]);
  const docs = await documentsDuPartenaire(db, { id: 'p', nom: 'ENSIO', owner_user_id: 'equipe' });
  expect(lecturesFactures).toEqual([['f-autorisee']]);
  expect(docs.length).toBe(1);
  expect(docs[0]?.facture?.numero).toBe('F-ESSAI');
  expect(Object.hasOwn(docs[0]?.facture ?? {}, 'id')).toBe(false);
});
it('ne lit aucune facture quand aucun attachement n’est autorisé', async () => {
  const { db, lecturesFactures } = baseEssai([{ ...document, created_by: 'autre-equipe' }]);
  expect(await documentsDuPartenaire(db, { id: 'p', nom: 'ENSIO', owner_user_id: 'equipe' })).toEqual([]);
  expect(lecturesFactures).toEqual([]);
});