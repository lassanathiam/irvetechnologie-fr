import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { concerneEnsio, concerneIcr, copieDistincte } from "./copie-ensio";

export async function resoudreCopieEnsio(supabase: SupabaseClient<Database>, principal: string, identite?: string | null) {
  if (!concerneEnsio(principal, identite)) return null;
  const { data, error } = await supabase.from("partenaires").select("email_copie")
    .eq("actif", true).eq("type", "donneur_ordre").ilike("nom", "ENSIO").maybeSingle();
  if (error) throw new Error(error.message);
  return copieDistincte(principal, data?.email_copie);
}

/** Copie des attachements : ICR utilise sa fiche partenaire, ENSIO conserve sa règle existante. */
export async function resoudreCopieAttachement(supabase: SupabaseClient<Database>, principal: string, identite?: string | null) {
  if (concerneIcr(principal, identite)) {
    const { data, error } = await supabase.from("partenaires").select("email_copie")
      .eq("actif", true).eq("type", "donneur_ordre").ilike("nom", "ICR ENERGY SYSTEM").maybeSingle();
    if (error) throw new Error(error.message);
    return copieDistincte(principal, data?.email_copie);
  }
  if (concerneEnsio(principal, identite)) return resoudreCopieEnsio(supabase, principal, identite);
  return null;
}