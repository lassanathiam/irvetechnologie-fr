import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { nomOperateur, operateurPourSerie, numeroSerieDepuisCode, peutDeclarerDefectueuse, peutSupprimerBorne, peutPoser, peutRecevoir, peutRemettre, type BorneClient, type StatutMateriel } from './materiel-client';

type Db = SupabaseClient<Database>;
const CHAMPS = 'id,partenaire_id,numero_serie,designation,operateur,statut,technicien_id,rendezvous_id,recu_at,remis_at,pose_at,note';
type Ligne = { id: string; partenaire_id: string | null; numero_serie: string; designation: string | null; operateur: string | null; statut: string; technicien_id: string | null; rendezvous_id: string | null; recu_at: string | null; remis_at: string | null; pose_at: string | null; note: string | null };

/** Adds the technician's name and the chantier label; nothing else from the chantier leaves the server. */
async function habiller(db: Db, lignes: Ligne[]): Promise<BorneClient[]> {
  const techIds = [...new Set(lignes.flatMap((l) => (l.technicien_id ? [l.technicien_id] : [])))];
  const rdvIds = [...new Set(lignes.flatMap((l) => (l.rendezvous_id ? [l.rendezvous_id] : [])))];
  const [techs, rdvs] = await Promise.all([
    techIds.length ? db.from('mission_techniciens').select('id,nom').in('id', techIds) : Promise.resolve({ data: [] as { id: string; nom: string }[] }),
    rdvIds.length ? db.from('rendezvous').select('id,client_nom,cp_ville').in('id', rdvIds) : Promise.resolve({ data: [] as { id: string; client_nom: string | null; cp_ville: string | null }[] }),
  ]);
  const nomTech = new Map((techs.data ?? []).map((t) => [t.id, t.nom]));
  const chantier = new Map((rdvs.data ?? []).map((r) => [r.id, [r.client_nom, r.cp_ville].filter(Boolean).join(' · ')]));
  return lignes.map((l) => ({
    id: l.id, numero_serie: l.numero_serie, designation: l.designation, operateur: l.operateur, statut: l.statut as StatutMateriel,
    technicien_id: l.technicien_id, technicien_nom: l.technicien_id ? nomTech.get(l.technicien_id) ?? null : null,
    rendezvous_id: l.rendezvous_id, chantier: l.rendezvous_id ? chantier.get(l.rendezvous_id) || null : null,
    recu_at: l.recu_at, remis_at: l.remis_at, pose_at: l.pose_at, note: l.note,
  }));
}

function serie(code: string): string {
  const n = numeroSerieDepuisCode(code);
  if (!n) throw new Error('Code illisible : numéro de série trop court. Saisissez-le à la main.');
  return n;
}

async function trouver(db: Db, partenaireId: string | null, numero: string): Promise<BorneClient | null> {
  const q = db.from('materiel_client').select(CHAMPS).eq('numero_serie', numero);
  const { data, error } = await (partenaireId ? q.eq('partenaire_id', partenaireId) : q.is('partenaire_id', null)).maybeSingle();
  if (error) throw new Error('Lecture du stock impossible.');
  return data ? (await habiller(db, [data]))[0] ?? null : null;
}

export async function stockPartenaire(db: Db, partenaireId: string) {
  const [bornes, techs, ops] = await Promise.all([
    db.from('materiel_client').select(CHAMPS).eq('partenaire_id', partenaireId).order('updated_at', { ascending: false }).limit(2000),
    db.from('mission_techniciens').select('id,nom').eq('actif', true).or(`partenaire_id.is.null,partenaire_id.eq.${partenaireId}`).order('nom'),
    db.from('materiel_operateurs').select('id,nom,prefixe').eq('partenaire_id', partenaireId).order('nom'),
  ]);
  if (bornes.error) throw new Error('Lecture du stock impossible.');
  return { bornes: await habiller(db, bornes.data ?? []), techniciens: techs.data ?? [], operateurs: ops.data ?? [] };
}

/** Operator of a scanned station: the explicit choice first (it teaches the next scans), otherwise recognised from the stock. */
async function classer(db: Db, partenaireId: string | null, numero: string, code: string, choisi: string | null | undefined): Promise<string | null> {
  const q = db.from('materiel_client').select('numero_serie,operateur').not('operateur', 'is', null).limit(5000);
  const { data } = await (partenaireId ? q.eq('partenaire_id', partenaireId) : q.is('partenaire_id', null));
  const connues = data ?? [];
  const declares = partenaireId ? (await db.from('materiel_operateurs').select('nom,prefixe').eq('partenaire_id', partenaireId)).data ?? [] : [];
  const noms = [...new Set([...declares.map((d) => d.nom), ...connues.flatMap((b) => (b.operateur ? [b.operateur] : []))])];
  return nomOperateur(choisi, noms) ?? operateurPourSerie(numero, code, connues, declares);
}

type ActionStock = { action: 'recevoir' | 'remettre' | 'reprendre' | 'retour' | 'supprimer' | 'classer'; operateur?: string | null | undefined; code: string; designation?: string | null | undefined; technicien_id?: string | null | undefined; motif?: string | null | undefined };

/** Every stock move by the contractor; the rule is re-read from the stored state, never from the screen. */
export async function actionStockPartenaire(db: Db, partenaireId: string, a: ActionStock): Promise<{ numero_serie: string; info: string | null; operateur: string | null }> {
  const numero = serie(a.code);
  const existante = await trouver(db, partenaireId, numero);
  const maintenant = new Date().toISOString();
  if (a.action === 'recevoir') {
    const d = peutRecevoir(existante);
    if (!d.ok) throw new Error(d.message);
    const designation = a.designation?.trim() || null;
    const operateur = (await classer(db, partenaireId, numero, a.code, a.operateur)) ?? existante?.operateur ?? null;
    const r = existante
      ? await db.from('materiel_client').update({ statut: 'en_stock', technicien_id: null, rendezvous_id: null, recu_at: maintenant, retour_at: null, note: null, operateur, ...(designation ? { designation } : {}) }).eq('id', existante.id)
      : await db.from('materiel_client').insert({ partenaire_id: partenaireId, numero_serie: numero, code_lu: a.code.slice(0, 500), designation, operateur, statut: 'en_stock', recu_at: maintenant });
    if (r.error) throw new Error(r.error.code === '23505' ? 'Borne déjà en stock.' : 'Enregistrement impossible.');
    return { numero_serie: numero, info: d.info, operateur };
  }
  if (a.action === 'remettre') {
    if (!a.technicien_id) throw new Error('Choisissez le technicien.');
    const { data: tech } = await db.from('mission_techniciens').select('id').eq('id', a.technicien_id).eq('actif', true).maybeSingle();
    if (!tech) throw new Error('Technicien introuvable.');
    const d = peutRemettre(existante, tech.id);
    if (!d.ok || !existante) throw new Error(d.ok ? 'Borne inconnue.' : d.message);
    const r = await db.from('materiel_client').update({ statut: 'remis', technicien_id: tech.id, remis_at: maintenant }).eq('id', existante.id).in('statut', ['en_stock', 'remis']);
    if (r.error) throw new Error('Enregistrement impossible.');
    return { numero_serie: numero, info: d.info, operateur: existante.operateur };
  }
  if (!existante) throw new Error('Borne inconnue dans votre stock.');
  if (a.action === 'classer') {
    // Changer l'opérateur ne touche ni à l'état ni au chantier : possible même pour une borne posée.
    const operateur = await classer(db, partenaireId, numero, '', a.operateur);
    const r = await db.from('materiel_client').update({ operateur: a.operateur?.trim() ? operateur : null }).eq('id', existante.id);
    if (r.error) throw new Error('Enregistrement impossible.');
    return { numero_serie: numero, info: null, operateur: a.operateur?.trim() ? operateur : null };
  }
  if (a.action === 'retour') {
    // Le bureau peut déclarer défectueuse une borne déjà posée : le chantier reste noté pour garder la trace.
    const d = peutDeclarerDefectueuse(existante, 'bureau');
    if (!d.ok) throw new Error(d.message);
    const r = await db.from('materiel_client').update({ statut: 'retour', retour_at: maintenant, note: noteDefaut('le bureau', a.motif) }).eq('id', existante.id).neq('statut', 'retour');
    if (r.error) throw new Error('Enregistrement impossible.');
    return { numero_serie: numero, info: null, operateur: existante.operateur };
  }
  if (existante.statut === 'pose') throw new Error('Borne déjà posée : elle ne peut plus être modifiée ici.');
  if (a.action === 'reprendre') {
    const r = await db.from('materiel_client').update({ statut: 'en_stock', technicien_id: null, rendezvous_id: null, remis_at: null, retour_at: null, note: null }).eq('id', existante.id).neq('statut', 'pose');
    if (r.error) throw new Error('Enregistrement impossible.');
  } else {
    const d = peutSupprimerBorne(existante.statut);
    if (!d.ok) throw new Error(d.message);
    const r = await db.from('materiel_client').delete().eq('id', existante.id).eq('statut', existante.statut);
    if (r.error) throw new Error('Suppression impossible.');
  }
  return { numero_serie: numero, info: null, operateur: existante.operateur };
}

/** What the technician sees: stations handed to him, and those recorded on the open chantier. */
export async function bornesTechnicien(db: Db, technicienId: string, rendezvousId: string | null) {
  const [remises, posees] = await Promise.all([
    db.from('materiel_client').select(CHAMPS).eq('technicien_id', technicienId).eq('statut', 'remis').order('remis_at', { ascending: false }).limit(200),
    rendezvousId ? db.from('materiel_client').select(CHAMPS).eq('rendezvous_id', rendezvousId).eq('statut', 'pose').order('pose_at') : Promise.resolve({ data: [] as Ligne[], error: null }),
  ]);
  if (remises.error || posees.error) throw new Error('Lecture du matériel impossible.');
  const defaut = rendezvousId ? await db.from('materiel_client').select(CHAMPS).eq('rendezvous_id', rendezvousId).eq('statut', 'retour').order('retour_at') : { data: [] as Ligne[] };
  return { remises: await habiller(db, remises.data ?? []), posees: await habiller(db, posees.data ?? []), defectueuses: await habiller(db, defaut.data ?? []) };
}

export async function poserBorne(db: Db, tech: { id: string; nom?: string | null }, rdv: { id: string; partenaire_id: string | null; reseau_client?: string | null }, code: string): Promise<{ numero_serie: string; info: string | null }> {
  const numero = serie(code);
  const existante = await trouver(db, rdv.partenaire_id, numero);
  const d = peutPoser(existante, tech.id, existante?.rendezvous_id === rdv.id);
  if (!d.ok) throw new Error(d.message);
  const maintenant = new Date().toISOString();
  const r = existante
    ? await db.from('materiel_client').update({ statut: 'pose', technicien_id: tech.id, rendezvous_id: rdv.id, pose_at: maintenant, note: d.info }).eq('id', existante.id).in('statut', ['en_stock', 'remis'])
    // Borne jamais réceptionnée : rangée chez l'opérateur reconnu, sinon chez celui du chantier.
    : await db.from('materiel_client').insert({ partenaire_id: rdv.partenaire_id, numero_serie: numero, code_lu: code.slice(0, 500), operateur: (await classer(db, rdv.partenaire_id, numero, code, null)) ?? (await classer(db, rdv.partenaire_id, numero, '', rdv.reseau_client)), statut: 'pose', technicien_id: tech.id, rendezvous_id: rdv.id, pose_at: maintenant, note: d.info });
  if (r.error) throw new Error(r.error.code === '23505' ? 'Cette borne vient d’être enregistrée.' : 'Enregistrement impossible.');
  // Alerte privée du donneur d'ordre ; un échec d'alerte n'annule jamais la pose enregistrée.
  if (rdv.partenaire_id) await db.rpc('alerter_partenaire', { _rdv: rdv.id, _type: 'materiel', _titre: 'Borne posée', _message: `Numéro de série ${numero}${tech.nom ? ` — posée par ${tech.nom}` : ''}`, _rubrique: 'stock' }).then(() => null, () => null);
  return { numero_serie: numero, info: d.info };
}

const noteDefaut = (qui: string, motif: string | null | undefined) => `Déclarée défectueuse par ${qui}${motif?.trim() ? ` : ${motif.trim().slice(0, 200)}` : ''}`;

/** On site: the technician declares the scanned station defective; it leaves the usable stock and the contractor is alerted. */
export async function declarerBorneDefectueuse(db: Db, tech: { id: string; nom?: string | null }, rdv: { id: string; partenaire_id: string | null; reseau_client?: string | null }, code: string, motif: string | null | undefined): Promise<{ numero_serie: string; info: string | null }> {
  const numero = serie(code);
  const existante = await trouver(db, rdv.partenaire_id, numero);
  const d = peutDeclarerDefectueuse(existante, 'technicien', existante?.rendezvous_id === rdv.id);
  if (!d.ok) throw new Error(d.message);
  const maintenant = new Date().toISOString(), note = noteDefaut(tech.nom?.trim() || 'le technicien', motif);
  const r = existante
    ? await db.from('materiel_client').update({ statut: 'retour', technicien_id: tech.id, rendezvous_id: rdv.id, retour_at: maintenant, note }).eq('id', existante.id).neq('statut', 'retour')
    : await db.from('materiel_client').insert({ partenaire_id: rdv.partenaire_id, numero_serie: numero, code_lu: code.slice(0, 500), operateur: (await classer(db, rdv.partenaire_id, numero, code, null)) ?? (await classer(db, rdv.partenaire_id, numero, '', rdv.reseau_client)), statut: 'retour', technicien_id: tech.id, rendezvous_id: rdv.id, retour_at: maintenant, note });
  if (r.error) throw new Error(r.error.code === '23505' ? 'Cette borne vient d’être enregistrée.' : 'Enregistrement impossible.');
  if (rdv.partenaire_id) await db.rpc('alerter_partenaire', { _rdv: rdv.id, _type: 'materiel', _titre: 'Borne défectueuse', _message: `Numéro de série ${numero} — ${note}`, _rubrique: 'stock' }).then(() => null, () => null);
  return { numero_serie: numero, info: d.info };
}

/** Undo of a wrong scan: the station goes back to the technician who scanned it, on this chantier only. */
export async function annulerPose(db: Db, tech: { id: string }, rendezvousId: string, borneId: string) {
  const r = await db.from('materiel_client').update({ statut: 'remis', rendezvous_id: null, pose_at: null, technicien_id: tech.id, remis_at: new Date().toISOString(), note: null }).eq('id', borneId).eq('rendezvous_id', rendezvousId).eq('statut', 'pose').select('id');
  if (r.error || !r.data?.length) throw new Error('Annulation impossible.');
  return { ok: true };
}

/** The contractor's own operator list; creating one before any scan lets the first station file itself. */
export async function gererOperateur(db: Db, partenaireId: string, a: { action: 'creer' | 'supprimer'; nom: string; prefixe?: string | null | undefined }) {
  const existants = (await db.from('materiel_operateurs').select('id,nom').eq('partenaire_id', partenaireId)).data ?? [];
  const nom = nomOperateur(a.nom, existants.map((e) => e.nom));
  if (!nom) throw new Error("Écrivez le nom de l'opérateur.");
  const deja = existants.find((e) => e.nom === nom);
  if (a.action === 'supprimer') {
    const utilise = await db.from('materiel_client').select('id', { count: 'exact', head: true }).eq('partenaire_id', partenaireId).eq('operateur', nom);
    if (utilise.count) throw new Error(`${utilise.count} borne(s) sont rangées chez ${nom} : changez d'abord leur opérateur.`);
    if (deja) await db.from('materiel_operateurs').delete().eq('id', deja.id);
    return { nom };
  }
  const prefixe = (a.prefixe ?? '').toUpperCase().replace(/[^A-Z0-9\-_/.]/g, '').slice(0, 20) || null;
  const r = deja ? await db.from('materiel_operateurs').update({ prefixe }).eq('id', deja.id) : await db.from('materiel_operateurs').insert({ partenaire_id: partenaireId, nom, prefixe });
  if (r.error) throw new Error('Enregistrement impossible.');
  return { nom };
}

/** Contractors whose stations are tracked by scan; everywhere else the scan is neither shown nor accepted. */
export async function partenairesAvecBornes(db: Db): Promise<Set<string>> {
  const { data } = await db.from('partenaires').select('id').eq('suivi_bornes', true);
  return new Set((data ?? []).map((p) => p.id));
}
export async function exigerSuiviBornes(db: Db, partenaireId: string | null): Promise<void> {
  if (!partenaireId || !(await partenairesAvecBornes(db)).has(partenaireId)) throw new Error('Le scan des bornes n’est pas utilisé sur ce chantier.');
}
