import { createClient } from "@supabase/supabase-js";
import { getRequest } from "@tanstack/react-start/server";
import { consultationComptee } from "./consultation";

/** Vrai quand la page publique est ouverte par un membre de l'équipe connecté à l'espace pro. */
async function ouvertParEquipe(): Promise<boolean> {
  try {
    const entete = getRequest()?.headers.get("authorization") ?? "";
    if (!entete.startsWith("Bearer ")) return false;
    const url = process.env["SUPABASE_URL"];
    const cle = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !cle) return false;
    const client = createClient(url, cle, {
      global: { headers: { Authorization: entete } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.rpc("is_staff");
    return !error && data === true;
  } catch {
    return false;
  }
}

/** À appeler avant d'enregistrer une ouverture : faux pour l'équipe, vrai pour le client. */
export async function ouvertureClient(interne?: boolean | null): Promise<boolean> {
  return consultationComptee({ equipe: await ouvertParEquipe(), interne: interne ?? false });
}
