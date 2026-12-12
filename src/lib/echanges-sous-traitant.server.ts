import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { fichierEchangeRecevable, type SaisieEchange } from "./echanges-sous-traitant";

type Db = SupabaseClient<Database>;
export async function lireEchanges(db: Db, partenaireId: string) {
  const r = await db.from("sous_traitant_echanges").select("id, fil_id, sujet, message, auteur, fichier_nom, created_at").eq("partenaire_id", partenaireId).order("created_at", { ascending: true }).limit(1000);
  if (r.error) throw new Error("Lecture des échanges impossible.");
  return r.data;
}
export async function envoyerEchange(db: Db, partenaireId: string, auteur: "bureau" | "partenaire", data: SaisieEchange) {
  const deja = await db.from("sous_traitant_echanges").select("id").eq("id", data.id).eq("partenaire_id", partenaireId).maybeSingle();
  if (deja.error) throw new Error("Vérification impossible.");
  if (deja.data) return { ok: true as const };
  let sujet = data.sujet;
  if (data.fil_id) {
    const fil = await db.from("sous_traitant_echanges").select("sujet, fil_id").eq("id", data.fil_id).eq("partenaire_id", partenaireId).maybeSingle();
    if (!fil.data || fil.data.fil_id) throw new Error("Sujet non accessible.");
    sujet = fil.data.sujet;
  }
  let path: string | null = null;
  if (data.fichier_nom && data.data_url) {
    const match = data.data_url.match(/^data:([^;]*);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error("Fichier illisible.");
    const bin = atob(match[2]!);
    if (!fichierEchangeRecevable(data.fichier_nom, bin.length)) throw new Error("Format non accepté ou fichier de plus de 8 Mo.");
    const ext = data.fichier_nom.split(".").pop()!.toLowerCase();
    if (ext === "pdf" && !bin.startsWith("%PDF-")) throw new Error("Le fichier n’est pas un PDF valide.");
    path = `partenaires/${partenaireId}/echanges/${data.id}.${ext}`;
    // Les fichiers libres sont toujours téléchargés, jamais exécutés ni affichés comme une page.
    const up = await db.storage.from("documents").upload(path, Uint8Array.from(bin, (c) => c.charCodeAt(0)), { contentType: "application/octet-stream", upsert: false });
    if (up.error) throw new Error("Envoi du fichier impossible.");
  }
  const r = await db.from("sous_traitant_echanges").insert({ id: data.id, partenaire_id: partenaireId, fil_id: data.fil_id, sujet, message: data.message, auteur, fichier_nom: path ? data.fichier_nom : null, fichier_path: path });
  if (r.error) {
    if (path) await db.storage.from("documents").remove([path]);
    throw new Error("Message non enregistré. Réessayez.");
  }
  return { ok: true as const };
}
export async function fichierEchange(db: Db, partenaireId: string, id: string) {
  const doc = await db.from("sous_traitant_echanges").select("fichier_nom, fichier_path").eq("id", id).eq("partenaire_id", partenaireId).maybeSingle();
  if (!doc.data?.fichier_path || !doc.data.fichier_nom) throw new Error("Fichier non accessible.");
  const lien = await db.storage.from("documents").createSignedUrl(doc.data.fichier_path, 60, { download: doc.data.fichier_nom });
  if (lien.error) throw new Error("Téléchargement impossible.");
  return lien.data.signedUrl;
}