/**
 * Repères de la carte du Planning, utilisables côté navigateur.
 * La couleur dit l'avancement du chantier (mêmes couleurs que les onglets),
 * la forme dit le donneur d'ordre : deux clients ne partagent jamais la même forme
 * tant qu'il y a moins de clients que de formes.
 */
import { nomDonneur } from "./etape-chantier";

/** Couleur de repère par avancement, alignée sur les onglets du Planning. */
export const COULEUR_CARTE_CATEGORIE: Record<string, string> = {
  problemes: "#dc2626",
  a_replanifier: "#f97316",
  partiels: "#f59e0b",
  en_cours: "#8b5cf6",
  a_planifier: "#0ea5e9",
  a_affecter: "#d946ef",
  programmes: "#2563eb",
  termines: "#14b8a6",
  clotures: "#059669",
  annules: "#71717a",
};

export const FORMES_CARTE = ["rond", "carre", "losange", "hexagone", "etoile", "pentagone"] as const;
export type FormeCarte = (typeof FORMES_CARTE)[number];

export const LIBELLE_SANS_CLIENT = "Sans donneur d'ordre";

/**
 * Une forme par donneur d'ordre. Le client qui a le plus de chantiers garde le rond ;
 * les autres suivent l'ordre de création de leur fiche partenaire (`anciennete`), puis
 * l'ordre alphabétique : un nouveau client prend la forme suivante sans déplacer les autres.
 */
export function formesParClient(
  noms: Array<string | null | undefined>,
  anciennete: Array<string | null | undefined> = [],
): Map<string, { forme: FormeCarte; nom: string }> {
  const comptes = new Map<string, { n: number; ecritures: Map<string, number> }>();
  for (const brut of noms) {
    const cle = nomDonneur(brut);
    const c = comptes.get(cle) ?? { n: 0, ecritures: new Map<string, number>() };
    c.n += 1;
    const ecrit = cle ? String(brut).trim() : LIBELLE_SANS_CLIENT;
    c.ecritures.set(ecrit, (c.ecritures.get(ecrit) ?? 0) + 1);
    comptes.set(cle, c);
  }
  const rangs = new Map(anciennete.map((n, i) => [nomDonneur(n), i] as const));
  const rang = (cle: string) => rangs.get(cle) ?? Number.MAX_SAFE_INTEGER;
  const principal = [...comptes.entries()].sort((a, b) => b[1].n - a[1].n || rang(a[0]) - rang(b[0]) || a[0].localeCompare(b[0]))[0]?.[0];
  const ordre = [...comptes.keys()].sort((a, b) =>
    Number(b === principal) - Number(a === principal) || rang(a) - rang(b) || a.localeCompare(b));
  return new Map(ordre.map((cle, i) => {
    const nom = [...comptes.get(cle)!.ecritures.entries()].sort((a, b) => b[1] - a[1])[0]![0];
    return [cle, { forme: FORMES_CARTE[i % FORMES_CARTE.length]!, nom }];
  }));
}

export function formeDuClient(formes: Map<string, { forme: FormeCarte }>, nom: string | null | undefined): FormeCarte {
  return formes.get(nomDonneur(nom))?.forme ?? "rond";
}

/** Dessin de la forme dans un carré de 34 unités. */
export function traceForme(forme: FormeCarte, couleur: string, bord = "#fff"): string {
  const style = `fill="${couleur}" stroke="${bord}" stroke-width="2.6" stroke-linejoin="round"`;
  switch (forme) {
    case "carre":
      return `<rect x="4" y="4" width="26" height="26" rx="4" ${style}/>`;
    case "losange":
      return `<polygon points="17,1.5 32.5,17 17,32.5 1.5,17" ${style}/>`;
    case "hexagone":
      return `<polygon points="9.5,3.5 24.5,3.5 32.5,17 24.5,30.5 9.5,30.5 1.5,17" ${style}/>`;
    case "etoile":
      return `<polygon points="17,1.5 21.6,11.2 32.2,12.4 24.3,19.6 26.4,30.1 17,24.9 7.6,30.1 9.7,19.6 1.8,12.4 12.4,11.2" ${style}/>`;
    case "pentagone":
      return `<polygon points="17,2 32.2,13.1 26.4,31 7.6,31 1.8,13.1" ${style}/>`;
    default:
      return `<circle cx="17" cy="17" r="14.5" ${style}/>`;
  }
}
