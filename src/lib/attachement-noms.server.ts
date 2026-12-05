import type { SupabaseClient } from "@supabase/supabase-js";

/** Expose only names of jobs already linked to authorized attachments, never operational dossiers. */
export async function avecNomsChantiers<T extends { id: string; rendezvous_id?: string | null }>(
  supabase: SupabaseClient,
  attachements: T[],
  lignes?: { attachement_id: string; rendezvous_id?: string | null }[],
) {
  let items = lignes;
  if (!items) {
    const q = await supabase.from("attachement_items").select("attachement_id, rendezvous_id").in("attachement_id", attachements.map((a) => a.id));
    if (q.error) throw new Error(q.error.message);
    items = q.data ?? [];
  }
  const ids = [...new Set([...attachements.map((a) => a.rendezvous_id), ...items.map((i) => i.rendezvous_id)].filter((id): id is string => Boolean(id)))];
  const noms = new Map<string, string>();
  for (let i = 0; i < ids.length; i += 200) {
    const q = await supabase.from("rendezvous").select("id, client_nom").in("id", ids.slice(i, i + 200));
    if (q.error) throw new Error(q.error.message);
    for (const r of q.data ?? []) noms.set(r.id, r.client_nom);
  }
  return attachements.map((a) => {
    const lies = [...new Set([a.rendezvous_id, ...items.filter((i) => i.attachement_id === a.id).map((i) => i.rendezvous_id)].filter((id): id is string => Boolean(id)))];
    return { ...a, chantiers: lies.map((id) => ({ client_nom: noms.get(id) ?? "" })).filter((c) => c.client_nom) };
  });
}
