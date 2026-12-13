import { z } from "zod";

/** Message de l'équipe au donneur d'ordre, ouvert en fenêtre à la consultation de l'attachement. */
export const MESSAGE_CLIENT_MAX = 1500;
export const LIBELLE_SUPPLEMENT = "Revalorisation accordée par le donneur d’ordre";

/** Réponse du donneur d'ordre : une note et un montant HT ajouté à l'attachement. */
export const saisieSupplement = z.object({
  signataire_nom: z.string().trim().min(2, "Indiquez votre nom.").max(120),
  note: z.string().trim().min(3, "Ajoutez une note.").max(1000),
  montant: z.number().positive("Indiquez un montant supérieur à 0.").max(100000),
});

type Att = { message_client?: string | null; statut: string; facture_id?: string | null };
type Prop = { nature?: string | null; statut: string; lignes?: unknown } | null | undefined;

const arrondi = (n: number) => Math.round(n * 100) / 100;

/** Ligne ajoutée à l'attachement une fois le supplément validé : toujours repérée TES. */
export function ligneSupplement(note: string, montant: number) {
  return { libelle: LIBELLE_SUPPLEMENT, description: note.trim(), quantite: 1, prix_unitaire: arrondi(montant), tes: true };
}

/** Le donneur d'ordre peut encore répondre : document ni annulé, ni refusé, ni facturé, sans réponse en attente. */
export function reponsePossible(a: Att, derniere: Prop): boolean {
  if (a.facture_id || ["annule", "refuse", "facture"].includes(a.statut)) return false;
  return derniere?.statut !== "en_attente";
}

/** Message à ouvrir en fenêtre, ou null : rien à afficher sans message, ni une fois le supplément ajouté. */
export function messageAOuvrir(a: Att, derniere: Prop): string | null {
  const texte = (a.message_client ?? "").trim();
  if (!texte || !reponsePossible(a, derniere)) return null;
  if (derniere?.nature === "supplement" && derniere.statut === "acceptee") return null;
  return texte;
}

/** Montant HT d'un supplément accordé (0 pour une valorisation complète). */
export function montantSupplement(p: Prop): number {
  if (p?.nature !== "supplement" || !Array.isArray(p.lignes)) return 0;
  return arrondi((p.lignes as { quantite?: unknown; prix_unitaire?: unknown }[]).reduce((t, l) => t + Number(l.quantite ?? 0) * Number(l.prix_unitaire ?? 0), 0));
}
