export type MaintenanceType =
  | "probleme_installation"
  | "mise_en_service"
  | "remise_en_etat"
  | "remplacement_borne";

export type PreAttachementArticle = {
  code: string;
  libelle: string;
  quantite: number;
  prix_unitaire: number;
  unite?: string;
  tes?: boolean;
};

export const TYPES_MAINTENANCE: {
  id: MaintenanceType;
  label: string;
  detail: string;
  prix_ht: number;
}[] = [
  {
    id: "probleme_installation",
    label: "Problème sur installation",
    detail: "Changement de tore de mesure, dépannage, reprise",
    prix_ht: 150,
  },
  {
    id: "mise_en_service",
    label: "Mise en service",
    detail: "Paramétrage, essais et mise en service de borne",
    prix_ht: 120,
  },
  {
    id: "remise_en_etat",
    label: "Remise en état",
    detail: "Remise en conformité ou réparation suite à anomalie",
    prix_ht: 150,
  },
  {
    id: "remplacement_borne",
    label: "Remplacement de borne",
    detail: "Dépose de l'ancienne borne et pose de la nouvelle",
    prix_ht: 150,
  },
];

export const ARTICLE_DEPLACEMENT_TS: PreAttachementArticle = {
  code: "deplacement_ts",
  libelle: "Forfait déplacement",
  quantite: 1,
  prix_unitaire: 100,
  unite: "forfait",
  tes: true,
};

export const ARTICLE_TS_SUPPLEMENTAIRE: PreAttachementArticle = {
  code: "ts_supplementaire",
  libelle: "TS supplémentaire (intervention / maintenance)",
  quantite: 1,
  prix_unitaire: 150,
  unite: "forfait",
  tes: true,
};

export function articlePourMaintenance(type: MaintenanceType): PreAttachementArticle {
  const found = TYPES_MAINTENANCE.find((t) => t.id === type) ?? TYPES_MAINTENANCE[0]!;
  return {
    code: `maint_${found.id}`,
    libelle: `Maintenance — ${found.label}`,
    quantite: 1,
    prix_unitaire: found.prix_ht,
    unite: "forfait",
    tes: false,
  };
}

export function articlePoseBorne(puissance?: string | null): PreAttachementArticle {
  const tri = /(11|22)/.test(puissance ?? "");
  return {
    code: tri ? "pose_borne_tri" : "pose_borne_mono",
    libelle: tri ? "Installation borne (11 - 22 kW)" : "Installation borne (7.4 kW)",
    quantite: 1,
    prix_unitaire: 300,
    unite: "forfait",
    tes: false,
  };
}

export function normaliserArticlesRetour(raw: unknown): PreAttachementArticle[] {
  if (!Array.isArray(raw)) return [];
  const out: PreAttachementArticle[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const libelle = typeof o["libelle"] === "string" ? o["libelle"].trim() : "";
    if (!libelle) continue;
    const quantite = Number(o["quantite"]);
    const prix = Number(o["prix_unitaire"]);
    if (!Number.isFinite(quantite) || quantite <= 0) continue;
    if (!Number.isFinite(prix) || prix < 0) continue;
    out.push({
      code: typeof o["code"] === "string" && o["code"].trim() ? o["code"].trim() : `art_${out.length + 1}`,
      libelle,
      quantite,
      prix_unitaire: prix,
      ...(typeof o["unite"] === "string" && o["unite"].trim() ? { unite: o["unite"].trim() } : {}),
      tes: Boolean(o["tes"]),
    });
  }
  return out;
}

export function totalPreAttachementHt(articles: PreAttachementArticle[]): number {
  return Math.round(articles.reduce((s, a) => s + a.quantite * a.prix_unitaire, 0) * 100) / 100;
}