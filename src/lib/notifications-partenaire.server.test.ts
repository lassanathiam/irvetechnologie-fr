import { expect, it } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { envoyerAlertePartenaire, lireNotificationsPartenaire, marquerNotificationPartenaire } from './notifications-partenaire.server';

function base() {
  const tables: Record<string, Record<string, unknown>[]> = {
    partenaires: [{ id: 'p', nom: 'ENSIO', type: 'donneur_ordre', actif: true, owner_user_id: 'staff', token: 'lien-prive', email: 'partenaire@example.test', email_copie: 'copie@example.test' }],
    rendezvous: [{ id: 'r', partenaire_id: 'p', user_id: 'staff' }, { id: 'r2', partenaire_id: 'autre', user_id: 'staff' }],
    partenaire_notifications: [{ id: 'n', partenaire_id: 'p', rendezvous_id: 'r', type: 'chantier_pause', titre: 'Travaux en pause', message: 'Essai', rubrique: 'suivi', verification: 'secret-evenement', lu_at: null }, { id: 'n2', partenaire_id: 'autre', rendezvous_id: 'r2', verification: 'autre-secret', lu_at: null }, { id: 'n3', partenaire_id: 'p', rendezvous_id: 'r2', type: 'chantier_pause', verification: 'ancien-secret', lu_at: null }],
  };
  const db = { from(table: string) {
    let data = tables[table] ?? []; let champs = ''; let patch: Record<string, unknown> | null = null;
    const q = { select: (s: string) => { champs = s; return q; }, eq: (k: string, v: unknown) => { data = data.filter(r => r[k] === v); return q; }, in: (k: string, ids: string[]) => { data = data.filter(r => ids.includes(String(r[k]))); return q; }, is: (k: string, v: unknown) => { data = data.filter(r => r[k] === v); return q; }, order: () => q, limit: () => q, update: (v: Record<string, unknown>) => { patch = v; return q; }, maybeSingle: async () => ({ data: data[0] ?? null, error: null }), then: (resolve: (v: unknown) => unknown) => { if (patch) for (const r of data) Object.assign(r, patch); const rows = champs ? data.map(r => Object.fromEntries(champs.split(',').map(k => [k, r[k]]))) : data; return Promise.resolve(resolve({ data: rows, error: null })); } }; return q;
  } } as unknown as SupabaseClient<Database>;
  return { db, tables };
}
it('les alertes restent privées et les dossiers transférés disparaissent sans exposer le secret', async () => {
  const { db } = base(); const n = await lireNotificationsPartenaire(db, 'p');
  expect(n.map(v => v.id)).toEqual(['n']); expect('verification' in n[0]).toBe(false);
});
it('marquer comme lue ne modifie jamais la notification d’un autre partenaire', async () => {
  const { db, tables } = base(); await marquerNotificationPartenaire(db, 'p', 'n2');
  expect(tables['partenaire_notifications'][1]['lu_at']).toBe(null);
  await marquerNotificationPartenaire(db, 'p', 'n'); expect(Boolean(tables['partenaire_notifications'][0]['lu_at'])).toBe(true);
});
it('un appel sans la preuve de l’événement ne peut pas envoyer d’email', async () => {
  const { db } = base(); let envois = 0;
  expect(await envoyerAlertePartenaire(db, 'n', 'mauvais-secret', async () => { envois++; })).toBe(false); expect(envois).toBe(0);
});
it('l’email utilise seulement les contacts enregistrés, avec copies et déduplication', async () => {
  const { db, tables } = base(); const envois: string[] = [];
  await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async (to) => { envois.push(to); });
  expect(envois).toEqual(['partenaire@example.test', 'copie@example.test', 'contacts@irvetechnologie.fr']);
  tables['partenaires'][0]['email_copie'] = 'PARTENAIRE@example.test'; envois.length = 0;
  await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async (to) => { envois.push(to); });
  expect(envois).toEqual(['partenaire@example.test', 'contacts@irvetechnologie.fr']);
});
it('aucun email n’est envoyé pour un chantier transféré à un autre partenaire', async () => {
  const { db } = base(); let envois = 0;
  await envoyerAlertePartenaire(db, 'n3', 'ancien-secret', async () => { envois++; }); expect(envois).toBe(0);
});
it('ENSIO historique reçoit les alertes avec une équipe unique, jamais plusieurs équipes', async () => {
  const { db, tables } = base(); tables['partenaires'][0]['owner_user_id'] = null; let envois = 0;
  await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; }); expect(envois).toBe(3);
  tables['rendezvous'].push({ id: 'ambigu', partenaire_id: 'p', user_id: 'autre-staff' }); envois = 0;
  await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; }); expect(envois).toBe(0);
});
it('un démarrage ou une annulation ne produit aucun email même si une ancienne alerte arrive', async () => {
  const { db, tables } = base(); let envois = 0;
  for (const message of ['Client — Travaux en cours.', 'Client — État : confirme']) {
    Object.assign(tables['partenaire_notifications'][0], { type: 'avancement', message });
    expect(await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; })).toBe(true);
  }
  expect(envois).toBe(0);
});
it('la clôture ne produit pas un second email général en plus du retour de travaux', async () => {
  const { db, tables } = base(); let envois = 0;
  Object.assign(tables['partenaire_notifications'][0], { type: 'chantier_termine', message: 'Client — Travaux terminés.' });
  expect(await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; })).toBe(true);
  Object.assign(tables['partenaire_notifications'][0], { type: 'avancement', message: 'Client — Travaux terminés.' });
  expect(await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; })).toBe(true);
  expect(envois).toBe(0);
});
it('le démarrage ICR transmet heure et motif à Lucas, Anaïs et au bureau', async () => {
  const { db, tables } = base();
  const partenaire = tables['partenaires']?.[0];
  const notification = tables['partenaire_notifications']?.[0];
  if (!partenaire || !notification) throw new Error('Données de test absentes');
  Object.assign(partenaire, { nom: 'ICR ENERGY SYSTEM', email_demarrage: true, email: 'lucas@icrenergysystem.fr', email_copie: 'anais@icrenergysystem.fr' });
  const message = 'Client — Travaux démarrés à 10:00. Démarrage tardif : Rendez-vous décalé à 10 h';
  Object.assign(notification, { type: 'chantier_demarre', titre: 'Chantier démarré', message });
  const envois: { to: string; message: string | undefined; key: string }[] = [];
  expect(await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async (to, data, key) => { envois.push({ to, message: data['message'], key }); })).toBe(true);
  expect(envois.map(e => e.to)).toEqual(['lucas@icrenergysystem.fr', 'anais@icrenergysystem.fr', 'contacts@irvetechnologie.fr']);
  for (const envoi of envois) {
    expect(envoi.message).toBe(message);
    expect(envoi.key).toBe(`alerte-partenaire-n-${envoi.to}`);
  }
});
it('ENSIO et les partenaires non abonnés ne reçoivent pas l’email de démarrage', async () => {
  const { db, tables } = base();
  const partenaire = tables['partenaires']?.[0];
  const notification = tables['partenaire_notifications']?.[0];
  if (!partenaire || !notification) throw new Error('Données de test absentes');
  Object.assign(notification, { type: 'chantier_demarre', titre: 'Chantier démarré' });
  let envois = 0;
  for (const nom of ['ENSIO', 'Autre donneur d’ordre']) {
    Object.assign(partenaire, { nom, email_demarrage: false });
    expect(await envoyerAlertePartenaire(db, 'n', 'secret-evenement', async () => { envois++; })).toBe(true);
  }
  expect(envois).toBe(0);
});