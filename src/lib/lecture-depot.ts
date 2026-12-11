/**
 * Lecture automatique des documents déposés par un donneur d'ordre pour l'entreprise.
 * Règles sans accès serveur : utilisables dans le navigateur comme côté serveur.
 */

export type RdvLu = {
  client_nom: string | null;
  client_telephone: string | null;
  client_email: string | null;
  adresse: string | null;
  cp_ville: string | null;
  /** Heure de Paris, « AAAA-MM-JJTHH:mm ». */
  date_debut: string | null;
  creneau_fin: string | null;
  type: "visite" | "installation" | "maintenance" | "sav" | "controle";
  designation: string | null;
  numero_dossier: string | null;
  notes: string | null;
  reseau_client: string | null;
};

export type RdvCree = { id: string; client_nom: string; adresse: string; cp_ville: string | null; date_debut: string | null; creneau_fin: string | null };

export type ResultatLecture = {
  genre: "planning" | "fiche" | "autre";
  resume: string;
  crees: RdvCree[];
  /** Déjà présents dans le planning : laissés tels quels. */
  existants: string[];
  /** Lignes lues sans nom de client ou sans adresse : jamais créées à l'aveugle. */
  incomplets: string[];
  /** Informations ajoutées sur le chantier d'une fiche (champs vides uniquement). */
  completes: string[];
  erreur: string | null;
};

type Depot = { interne_partenaire: boolean; mode_integration: string; statut: string; lecture_statut: string | null; lecture_at: string | null };

const DELAI_REPRISE_MS = 5 * 60 * 1000;

const lectureBloquee = (d: Depot, maintenant: number) =>
  d.lecture_statut === "en_cours" && d.lecture_at != null && maintenant - Date.parse(d.lecture_at) < DELAI_REPRISE_MS;

/** Seuls les documents confiés à l'entreprise et encore à traiter sont lus : jamais un planning interne du partenaire. */
export function depotConcerne(d: Depot) {
  return !d.interne_partenaire && d.mode_integration === "equipe" && d.statut === "en_attente";
}

/** Lecture lancée toute seule : une seule fois, jamais relancée après un échec (pas de crédits consommés en boucle). */
export function depotALireAuto(d: Depot, maintenant: number) {
  if (!depotConcerne(d) || lectureBloquee(d, maintenant)) return false;
  return d.lecture_statut == null || d.lecture_statut === "en_cours";
}

/** Relecture demandée par l'équipe : possible tant que le document reste à traiter. */
export function depotRelisible(d: Depot, maintenant: number) {
  return depotConcerne(d) && !lectureBloquee(d, maintenant);
}

export const DELAI_REPRISE_LECTURE_MS = DELAI_REPRISE_MS;

const NOM_VIDE = /^(client )?(a|à) (preciser|préciser)$/i;

/** Un rendez-vous n'est créé que s'il a un vrai nom de client et une adresse. */
export function rdvCreable(r: Pick<RdvLu, "client_nom" | "adresse">) {
  const nom = (r.client_nom ?? "").trim();
  return nom.length >= 2 && !NOM_VIDE.test(nom) && (r.adresse ?? "").trim().length >= 3;
}

/** Ce que la lecture a le droit de faire du document. */
export function actionDepot(nature: string, rendezvousId: string | null, lus: Pick<RdvLu, "client_nom" | "adresse">[]): "creer_rdv" | "ranger_fiche" | "aucune" {
  if (nature === "fiche") return rendezvousId ? "ranger_fiche" : "aucune";
  return lus.some(rdvCreable) ? "creer_rdv" : "aucune";
}

type ChantierFiche = {
  client_telephone: string | null;
  client_email: string | null;
  cp_ville: string | null;
  designation: string | null;
  reseau_client: string | null;
  creneau_fin: string | null;
  date_a_confirmer: boolean;
  statut: string;
};

/** Une fiche ne complète que les informations vides du chantier ; la date seulement si elle restait à confirmer. */
export function complementsFiche(c: ChantierFiche, lu: RdvLu) {
  const maj: { client_telephone?: string; client_email?: string; cp_ville?: string; designation?: string; reseau_client?: string; creneau_fin?: string; date_debut_paris?: string } = {};
  const libelles: string[] = [];
  const vide = (v: string | null) => !v || !v.trim();
  if (vide(c.client_telephone) && lu.client_telephone) { maj.client_telephone = lu.client_telephone; libelles.push("téléphone du client"); }
  if (vide(c.client_email) && lu.client_email) { maj.client_email = lu.client_email; libelles.push("email du client"); }
  if (vide(c.cp_ville) && lu.cp_ville) { maj.cp_ville = lu.cp_ville; libelles.push("code postal et ville"); }
  if (vide(c.designation) && lu.designation) { maj.designation = lu.designation; libelles.push("désignation"); }
  if (vide(c.reseau_client) && lu.reseau_client) { maj.reseau_client = lu.reseau_client; libelles.push("client du donneur d’ordre"); }
  if (c.date_a_confirmer && c.statut === "planifie" && lu.date_debut) {
    maj.date_debut_paris = lu.date_debut; libelles.push("date et heure du rendez-vous");
    if (lu.creneau_fin) maj.creneau_fin = lu.creneau_fin;
  } else if (vide(c.creneau_fin) && lu.creneau_fin && !lu.date_debut) { maj.creneau_fin = lu.creneau_fin; libelles.push("fin du créneau"); }
  return { maj, libelles };
}

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const liste = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 100) : []);

/** Relit le résultat enregistré sans jamais faire confiance à sa forme. */
export function lireResultat(v: unknown): ResultatLecture | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const genre = o["genre"] === "planning" || o["genre"] === "fiche" ? o["genre"] : "autre";
  const crees: RdvCree[] = (Array.isArray(o["crees"]) ? o["crees"] : []).flatMap((x) => {
    const r = (x ?? {}) as Record<string, unknown>;
    if (typeof r["id"] !== "string") return [];
    return [{ id: r["id"], client_nom: texte(r["client_nom"], 160), adresse: texte(r["adresse"], 300), cp_ville: texte(r["cp_ville"], 160) || null, date_debut: texte(r["date_debut"], 40) || null, creneau_fin: texte(r["creneau_fin"], 5) || null }];
  });
  return { genre, resume: texte(o["resume"], 2000), crees, existants: liste(o["existants"]), incomplets: liste(o["incomplets"]), completes: liste(o["completes"]), erreur: texte(o["erreur"], 300) || null };
}

/** Phrase visible par le partenaire et l'équipe une fois la lecture terminée. */
export function reponseLecture(r: Pick<ResultatLecture, "crees" | "existants" | "incomplets" | "completes">, action: "creer_rdv" | "ranger_fiche") {
  if (action === "ranger_fiche") return `Fiche lue et rangée sur le chantier${r.completes.length ? ` ; ajouté : ${r.completes.join(", ")}` : " ; aucune information du chantier modifiée"}.`;
  const parties = [`${r.crees.length} rendez-vous créé(s) après lecture automatique`];
  if (r.existants.length) parties.push(`${r.existants.length} déjà au planning, conservé(s) sans modification`);
  if (r.incomplets.length) parties.push(`${r.incomplets.length} ligne(s) incomplète(s) à vérifier`);
  return `${parties.join(" ; ")}.`;
}
