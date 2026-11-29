export type CheckState = "ok" | "nc" | "na";

export type ChecklistItem = { key: string; label: string };
export type ChecklistSection = { key: string; title: string; items: ChecklistItem[] };

/** Points de contrôle d'une installation IRVE (mode 3 / IEC 61851). */
export const CHECKLIST: ChecklistSection[] = [
  {
    key: "prealables",
    title: "A. Préalables & documents",
    items: [
      { key: "devis", label: "Devis / bon de commande signé conforme aux travaux réalisés" },
      { key: "autorisation", label: "Autorisation propriétaire / syndic / bailleur obtenue" },
      { key: "fiche_borne", label: "Notice et fiche technique de la borne disponibles" },
      { key: "photos_avant", label: "Photos avant travaux réalisées" },
      { key: "coupure", label: "Consignation / coupure de l'installation avant intervention" },
      { key: "epi", label: "EPI portés et zone de travail sécurisée" },
    ],
  },
  {
    key: "alimentation",
    title: "B. Alimentation & protections",
    items: [
      { key: "circuit_dedie", label: "Circuit dédié à la borne, sans autre récepteur" },
      { key: "disjoncteur", label: "Disjoncteur courbe C calibré selon la puissance (16/20/32 A)" },
      { key: "differentiel", label: "Différentiel 30 mA dédié (type A + DDR-DC 6 mA ou type B)" },
      { key: "section", label: "Section des conducteurs conforme (longueur / intensité)" },
      { key: "chute_tension", label: "Chute de tension calculée < 5 %" },
      { key: "serrage", label: "Serrage au couple des connexions vérifié" },
      { key: "reperage", label: "Repérage et étiquetage du circuit au tableau" },
      { key: "tableau_etat", label: "Tableau existant en bon état / capacité suffisante" },
      { key: "aval_amont", label: "Raccordement amont (type II, coffret, GTL) conforme" },
    ],
  },
  {
    key: "cheminement",
    title: "C. Cheminement & pose",
    items: [
      { key: "mode_pose", label: "Mode de pose conforme (goulotte / IRL / TPC / chemin de câble)" },
      { key: "enfouissement", label: "Tranchée : profondeur ≥ 50 cm + grillage avertisseur" },
      { key: "fixations", label: "Fixations et supports adaptés au support" },
      { key: "traversees", label: "Traversées de parois rebouchées et étanchées" },
      { key: "protection_meca", label: "Protection mécanique des zones exposées" },
      { key: "borne_fixation", label: "Borne fixée à hauteur réglementaire (0,90 – 1,20 m)" },
      { key: "ip_ik", label: "Indices IP / IK respectés (intérieur / extérieur)" },
      { key: "esthetique", label: "Finitions et remise en état des supports" },
    ],
  },
  {
    key: "terre",
    title: "D. Terre & mesures électriques",
    items: [
      { key: "continuite", label: "Continuité du conducteur de protection (PE) vérifiée" },
      { key: "prise_terre", label: "Prise de terre existante et conforme (< 100 Ω)" },
      { key: "isolement", label: "Mesure d'isolement réalisée (≥ 0,5 MΩ)" },
      { key: "test_ddr", label: "Test de déclenchement du différentiel réalisé" },
      { key: "tension", label: "Tension et rotation des phases contrôlées" },
      { key: "absence_defaut", label: "Absence de défaut d'isolement / court-circuit" },
    ],
  },
  {
    key: "fonctions",
    title: "E. Paramétrage & fonctions de la borne",
    items: [
      { key: "puissance_param", label: "Puissance de charge paramétrée selon l'abonnement" },
      { key: "tic_linky", label: "Connexion TIC / Linky raccordée et lue par la borne" },
      { key: "delesteur", label: "Délesteur / gestion dynamique de charge opérationnel" },
      { key: "compteur", label: "Mesure d'énergie / compteur interne fonctionnel" },
      { key: "rfid", label: "Badges RFID appairés et testés" },
      { key: "reseau", label: "Connexion Wi-Fi / 4G / Ethernet établie" },
      { key: "supervision", label: "Supervision (OCPP / application) active" },
      { key: "verrouillage", label: "Verrouillage du câble / trappe fonctionnel" },
      { key: "maj", label: "Mise à jour du firmware effectuée" },
    ],
  },
  {
    key: "securite",
    title: "F. Sécurité & conformité",
    items: [
      { key: "dc6ma", label: "Détection de courant résiduel continu 6 mA présente" },
      { key: "parafoudre", label: "Protection contre les surtensions (si requise)" },
      { key: "arret_urgence", label: "Coupure d'urgence accessible et identifiée" },
      { key: "mode3", label: "Charge en mode 3, prise T2 (pas de prise domestique)" },
      { key: "pas_rallonge", label: "Aucune rallonge ni multiprise sur le circuit" },
      { key: "nfc15100", label: "Installation conforme NF C 15-100 (§ IRVE) et IEC 61851" },
    ],
  },
  {
    key: "essais",
    title: "G. Essais fonctionnels",
    items: [
      { key: "essai_vide", label: "Essai à vide / autotest de la borne concluant" },
      { key: "essai_vehicule", label: "Charge réelle avec véhicule validée" },
      { key: "arret_reprise", label: "Arrêt puis reprise de charge testés" },
      { key: "echauffement", label: "Absence d'échauffement anormal après essai" },
      { key: "remise_service", label: "Remise en service du tableau et vérification globale" },
    ],
  },
  {
    key: "livraison",
    title: "H. Fin de chantier & livraison",
    items: [
      { key: "nettoyage", label: "Chantier nettoyé et évacuation des déchets" },
      { key: "notices", label: "Notices et documents remis au client" },
      { key: "formation", label: "Prise en main / formation du client réalisée" },
      { key: "photos_apres", label: "Photos après travaux réalisées" },
      { key: "consuel", label: "Attestation de conformité / Consuel prévue ou transmise" },
      { key: "garantie", label: "Garanties légales et formule Sérénité présentées au client" },
    ],
  },
];

/** Version courte, orientée assureur : fin d'installation IRVE. */
export const CHECKLIST_ASSURANCE: ChecklistSection[] = [
  {
    key: "identification",
    title: "1. Identification",
    items: [
      { key: "adresse", label: "Adresse du chantier renseignée" },
      { key: "client", label: "Nom du client renseigné" },
      { key: "date", label: "Date d'installation renseignée" },
      { key: "installateur", label: "Installateur / entreprise identifié" },
      { key: "marque_modele", label: "Marque et modèle de la borne relevés" },
      { key: "serie", label: "Numéro de série de la borne relevé" },
      { key: "puissance", label: "Puissance de la borne relevée (7,4 / 11 / 22 kW)" },
    ],
  },
  {
    key: "electrique",
    title: "2. Installation électrique",
    items: [
      { key: "regles", label: "Installation réalisée conformément aux règles applicables" },
      { key: "circuit_dedie", label: "Circuit dédié à la borne" },
      { key: "section", label: "Section des conducteurs conforme" },
      { key: "disjoncteur", label: "Protection par disjoncteur adaptée" },
      { key: "differentiel", label: "Protection différentielle adaptée" },
      { key: "terre", label: "Mise à la terre vérifiée" },
      { key: "continuite", label: "Continuité du conducteur de protection vérifiée" },
      { key: "serrage", label: "Serrage / raccordement des connexions vérifié" },
      { key: "tableau", label: "Tableau électrique correctement identifié" },
    ],
  },
  {
    key: "borne",
    title: "3. Borne et protections",
    items: [
      { key: "fixation", label: "Borne correctement fixée" },
      { key: "cablage", label: "Câblage correctement raccordé" },
      { key: "surintensites", label: "Protection contre les surintensités" },
      { key: "ddr", label: "Protection différentielle en place" },
      { key: "surtensions", label: "Protection contre les surtensions si prévue / requise" },
      { key: "ip", label: "Indice de protection / pose extérieure conforme si applicable" },
      { key: "coupure", label: "Arrêt ou coupure de l'alimentation accessible" },
    ],
  },
  {
    key: "essais",
    title: "4. Essais et mise en service",
    items: [
      { key: "sous_tension", label: "Mise sous tension effectuée" },
      { key: "test_charge", label: "Test de charge effectué" },
      { key: "communication", label: "Communication avec le véhicule vérifiée" },
      { key: "declenchement", label: "Déclenchement des protections testé" },
      { key: "anomalie", label: "Absence d'anomalie constatée" },
      { key: "operationnelle", label: "Borne opérationnelle à la remise au client" },
    ],
  },
];

export type MesureField = { key: string; label: string; unit?: string; placeholder?: string };

export const MESURES: MesureField[] = [
  { key: "disjoncteur", label: "Calibre disjoncteur", unit: "A", placeholder: "32" },
  { key: "section", label: "Section câble", unit: "mm²", placeholder: "5G6" },
  { key: "longueur", label: "Longueur du câble", unit: "m", placeholder: "18" },
  { key: "terre", label: "Résistance de terre", unit: "Ω", placeholder: "42" },
  { key: "isolement", label: "Isolement mesuré", unit: "MΩ", placeholder: "> 500" },
  { key: "ddr_courant", label: "Déclenchement DDR", unit: "mA", placeholder: "22" },
  { key: "ddr_temps", label: "Temps de déclenchement", unit: "ms", placeholder: "28" },
  { key: "tension", label: "Tension mesurée", unit: "V", placeholder: "232" },
  { key: "puissance", label: "Puissance paramétrée", unit: "kW", placeholder: "7,4" },
  { key: "courant_charge", label: "Courant en charge", unit: "A", placeholder: "31" },
  { key: "couple_borne", label: "Couple de serrage — bornier borne", unit: "N·m", placeholder: "2,5" },
  { key: "couple_protections", label: "Couple de serrage — disjoncteur / différentiel", unit: "N·m", placeholder: "2,5" },
  { key: "couple_repartiteur", label: "Couple de serrage — répartiteur / peigne", unit: "N·m", placeholder: "2" },
];

/** Mesures exigées par l'assureur (valeurs chiffrées, pas de simple « conforme »). */
export const MESURES_ASSURANCE: MesureField[] = [
  { key: "tension", label: "Tension mesurée", unit: "V", placeholder: "232" },
  { key: "terre", label: "Résistance de terre", unit: "Ω", placeholder: "42" },
  { key: "ddr_courant", label: "Test différentiel — courant", unit: "mA", placeholder: "22" },
  { key: "ddr_temps", label: "Test différentiel — temps", unit: "ms", placeholder: "28" },
  { key: "courant_max", label: "Intensité maximale", unit: "A", placeholder: "32" },
  { key: "puissance_testee", label: "Puissance de charge testée", unit: "kW", placeholder: "7,4" },
  { key: "couple_borne", label: "Couple de serrage — bornier borne", unit: "N·m", placeholder: "2,5" },
  { key: "couple_protections", label: "Couple de serrage — disjoncteur / différentiel", unit: "N·m", placeholder: "2,5" },
  { key: "couple_repartiteur", label: "Couple de serrage — répartiteur / peigne", unit: "N·m", placeholder: "2" },
];

export const RAPPORT_TYPES = {
  controle: {
    label: "Rapport de contrôle",
    subtitle: "Vérification technique de l'installation",
  },
  conformite: {
    label: "Rapport de conformité d'installation",
    subtitle: "Fin de travaux — attestation de bonne exécution",
  },
  assurance: {
    label: "Rapport de fin d'installation (assureur)",
    subtitle: "Version courte, mesures chiffrées et 4 photos justificatives",
  },
} as const;

export type RapportType = keyof typeof RAPPORT_TYPES;

export function checklistFor(type: RapportType): ChecklistSection[] {
  return type === "assurance" ? CHECKLIST_ASSURANCE : CHECKLIST;
}

export function mesuresFor(type: RapportType): MesureField[] {
  return type === "assurance" ? MESURES_ASSURANCE : MESURES;
}

/** Photos obligatoires du dossier assureur. */
export const PHOTOS_REQUISES = [
  { key: "borne", label: "Borne installée" },
  { key: "raccordement", label: "Raccordement / arrivée électrique" },
  { key: "tableau", label: "Tableau électrique avec les protections" },
  { key: "etiquette", label: "Étiquette borne (marque, modèle, n° de série)" },
] as const;

export type PhotoKind = (typeof PHOTOS_REQUISES)[number]["key"];

export const CHECK_LABEL: Record<CheckState, string> = { ok: "Conforme", nc: "Non conforme", na: "Sans objet" };


/* ------------------------------------------------------------------ *
 * Version « Essentiel » : les points indispensables uniquement.
 * ------------------------------------------------------------------ */

export const CHECKLIST_ESSENTIEL: ChecklistSection[] = [
  {
    key: "electrique",
    title: "1. Alimentation & protections",
    items: [
      { key: "circuit_dedie", label: "Circuit dédié à la borne" },
      { key: "disjoncteur", label: "Disjoncteur calibré selon la puissance" },
      { key: "differentiel", label: "Différentiel 30 mA + détection 6 mA DC" },
      { key: "section", label: "Section des conducteurs conforme à la longueur" },
      { key: "serrage", label: "Serrage des connexions vérifié" },
      { key: "reperage", label: "Circuit repéré au tableau" },
    ],
  },
  {
    key: "terre",
    title: "2. Terre & mesures",
    items: [
      { key: "continuite", label: "Continuité du conducteur de protection (PE)" },
      { key: "prise_terre", label: "Prise de terre conforme" },
      { key: "isolement", label: "Mesure d'isolement réalisée" },
      { key: "test_ddr", label: "Test de déclenchement du différentiel réalisé" },
    ],
  },
  {
    key: "pose",
    title: "3. Pose & essais",
    items: [
      { key: "borne_fixation", label: "Borne fixée et cheminement protégé" },
      { key: "puissance_param", label: "Puissance paramétrée selon l'abonnement" },
      { key: "essai_vehicule", label: "Charge réelle avec véhicule validée" },
      { key: "formation", label: "Prise en main du client réalisée" },
      { key: "nfc15100", label: "Installation conforme NF C 15-100 (§ IRVE)" },
    ],
  },
];

export type ChecklistMode = "essentiel" | "complet";

export function checklistForMode(type: RapportType, mode: ChecklistMode): ChecklistSection[] {
  if (mode === "essentiel") return CHECKLIST_ESSENTIEL;
  return checklistFor(type);
}

/** La présentation des garanties demande toujours une réponse explicite. */
export function allOk(sections: ChecklistSection[]): Record<string, CheckState> {
  const next: Record<string, CheckState> = {};
  for (const s of sections) for (const i of s.items) {
    if (i.key !== "garantie") next[`${s.key}.${i.key}`] = "ok";
  }
  return next;
}

/** Le document contient seulement les réponses visibles et réellement choisies. */
export function checklistEnregistree(checks: Record<string, CheckState>): Record<string, CheckState> {
  return { ...checks };
}

/** Conserve aussi les réponses historiques du formulaire essentiel. */
export function sectionsRapport(type: RapportType, checks: Record<string, CheckState>): ChecklistSection[] {
  const sections = checklistFor(type);
  const known = new Set(sections.flatMap((s) => s.items.map((i) => `${s.key}.${i.key}`)));
  const extras = CHECKLIST_ESSENTIEL.map((s) => ({ ...s, key: s.key, title: `${s.title} — contrôle essentiel`,
    items: s.items.filter((i) => !known.has(`${s.key}.${i.key}`) && checks[`${s.key}.${i.key}`] !== undefined),
  })).filter((s) => s.items.length);
  return [...sections, ...extras];
}

/* ------------------------------------------------------------------ *
 * Typologies présélectionnables
 * ------------------------------------------------------------------ */

export type TypologieGroup = {
  key: "puissance" | "phase" | "pose" | "cheminement";
  label: string;
  options: string[];
};

export const TYPOLOGIES: TypologieGroup[] = [
  { key: "puissance", label: "Puissance de la borne", options: ["3,7 kW", "7,4 kW", "11 kW", "22 kW"] },
  { key: "phase", label: "Raccordement", options: ["Monophasé", "Triphasé"] },
  { key: "pose", label: "Pose", options: ["Murale intérieure", "Murale extérieure", "Sur pied"] },
  { key: "cheminement", label: "Cheminement", options: ["Apparent (goulotte)", "Encastré", "Tranchée"] },
];

export type Typologie = Partial<Record<TypologieGroup["key"], string>>;

/** Valeurs conseillées déduites de la puissance choisie. */
export const PRESET_PUISSANCE: Record<string, { disjoncteur: string; section: string; courant_charge: string; puissance: string }> = {
  "3,7 kW": { disjoncteur: "20", section: "3G4", courant_charge: "16", puissance: "3,7" },
  "7,4 kW": { disjoncteur: "40", section: "3G6", courant_charge: "32", puissance: "7,4" },
  "11 kW": { disjoncteur: "20", section: "5G4", courant_charge: "16", puissance: "11" },
  "22 kW": { disjoncteur: "40", section: "5G6", courant_charge: "32", puissance: "22" },
};

/** Mesures préremplies à partir d'une typologie (les valeurs saisies sont conservées). */
/**
 * Couples de serrage usuels (N·m) selon la section du câble d'alimentation.
 * Valeurs courantes des fabricants (Schneider, Legrand, Hager) et des notices
 * de bornes résidentielles ; la notice de l'appareil reste prioritaire.
 */
export function couplesSerrage(section?: string): { couple_borne: string; couple_protections: string; couple_repartiteur: string } {
  const mm = Number((section ?? "").replace(",", ".").match(/G?(\d+(?:\.\d+)?)\s*$/i)?.[1] ?? 6);
  if (mm <= 2.5) return { couple_borne: "1,2", couple_protections: "2", couple_repartiteur: "1,2" };
  if (mm <= 4) return { couple_borne: "2", couple_protections: "2", couple_repartiteur: "1,5" };
  if (mm <= 6) return { couple_borne: "2,5", couple_protections: "2,5", couple_repartiteur: "2" };
  if (mm <= 10) return { couple_borne: "3", couple_protections: "3", couple_repartiteur: "2,5" };
  return { couple_borne: "3,5", couple_protections: "3,5", couple_repartiteur: "3" };
}

/** Complète seulement les couples vides (une valeur saisie n'est jamais écrasée). */
export function avecCouples(current: Record<string, string>): Record<string, string> {
  const c = couplesSerrage(current.section);
  return {
    ...current,
    couple_borne: current.couple_borne || c.couple_borne,
    couple_protections: current.couple_protections || c.couple_protections,
    couple_repartiteur: current.couple_repartiteur || c.couple_repartiteur,
  };
}

export function mesuresFromTypologie(t: Typologie, current: Record<string, string>): Record<string, string> {
  const preset = t.puissance ? PRESET_PUISSANCE[t.puissance] : undefined;
  if (!preset) return avecCouples(current);
  return avecCouples({
    ...current,
    disjoncteur: current.disjoncteur || preset.disjoncteur,
    section: current.section || preset.section,
    courant_charge: current.courant_charge || preset.courant_charge,
    courant_max: current.courant_max || preset.disjoncteur,
    puissance: current.puissance || preset.puissance,
    puissance_testee: current.puissance_testee || preset.puissance,
    tension: current.tension || (t.phase === "Triphasé" ? "400" : "230"),
  });
}

/** Abonnements Enedis courants (kVA). */
export const ABONNEMENTS_KVA = ["3 kVA", "6 kVA", "9 kVA", "12 kVA", "15 kVA", "18 kVA", "24 kVA", "30 kVA", "36 kVA", "Je ne sais pas"];

/** Puissance de borne demandée côté client. */
export const PUISSANCES_BORNE = ["3,7 kW", "7,4 kW", "11 kW", "22 kW", "À définir avec vous"];

/** Alerte quand la borne demandée dépasse ce que l'abonnement peut fournir. */
export function alerteAbonnement(kva: string, borne: string): string | null {
  const k = Number(kva.replace(/[^0-9]/g, ""));
  const b = Number(borne.replace(",", ".").replace(/[^0-9.]/g, ""));
  if (!k || !b) return null;
  if (b + 2 > k) {
    return `Avec un abonnement de ${k} kVA, une borne de ${borne} sollicite presque toute votre puissance. Nous prévoirons un pilotage dynamique de la charge, ou une augmentation d'abonnement auprès de votre fournisseur.`;
  }
  return null;
}
