import * as React from "react";
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { COMPANY } from "@/lib/company";

export type ChantierTermineData = {
  client_nom: string;
  adresse?: string | null;
  objet?: string | null;
  partenaire?: string | null;
  /** Prénom/nom du technicien uniquement — jamais le nom de son entreprise. */
  technicien?: string | null;
  demarre_at?: string | null;
  termine_at: string;
  duree_min?: number | null;
  type_intervention?: string | null;
  maintenance_label?: string | null;
  puissance_borne?: string | null;
  phase_installation?: string | null;
  type_pose?: string | null;
  metrage_inclus_m?: number | null;
  metrage_reel_m?: number | null;
  supplement_m?: number | null;
  observations?: string | null;
  delestage?: boolean | null;
  repartiteur?: boolean | null;
  articles?: { libelle: string; quantite: number; unite?: string | null }[] | null;
  photos?: { url: string; libelle: string }[] | null;
  /** Lien de téléchargement du dossier photos complet (ZIP). */
  zip_url?: string | null;
  /** Lien public du PV signé (page client avec téléchargement PDF), si un PV est signé. */
  pv_url?: string | null;
};

const dureeFr = (min?: number | null) => {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
};

const dateFr = (value?: string | null) => value ? new Date(value).toLocaleString("fr-FR", {
  timeZone: "Europe/Paris",
  dateStyle: "short",
  timeStyle: "short",
}) : null;

function Ligne({ label, valeur }: { label: string; valeur?: string | null }) {
  if (!valeur) return null;
  return <Text style={{ fontSize: 14, margin: "8px 0" }}><strong>{label} :</strong> {valeur}</Text>;
}

function ChantierTermineEmail(data: ChantierTermineData) {
  const duree = dureeFr(data.duree_min);
  return (
    <Html lang="fr">
      <Head />
      <Preview>{`Retour de travaux — ${data.client_nom}`}</Preview>
      <Body style={{ backgroundColor: "#f5f7f6", fontFamily: "Arial, sans-serif", margin: 0 }}>
        <Container
          style={{ maxWidth: 560, margin: "24px auto", background: "#ffffff", padding: 24 }}
        >
          <Heading style={{ fontSize: 20, margin: "0 0 8px" }}>Retour de travaux — chantier terminé</Heading>
          <Text style={{ fontSize: 14, color: "#334", margin: "0 0 16px" }}>
            L&apos;intervention chez <strong>{data.client_nom}</strong> est terminée.
          </Text>
          <Hr />
          <Section>
            <Ligne label="Objet" valeur={data.objet} />
            <Ligne label="Adresse" valeur={data.adresse} />
            <Ligne label="Donneur d’ordre" valeur={data.partenaire} />
            <Ligne label="Technicien" valeur={data.technicien} />
            <Ligne label="Intervention" valeur={data.maintenance_label || data.type_intervention} />
            <Ligne label="Arrivée sur site" valeur={dateFr(data.demarre_at)} />
            <Ligne label="Fin des travaux" valeur={dateFr(data.termine_at)} />
            <Ligne label="Durée sur site" valeur={duree} />
            <Ligne label="Puissance de la borne" valeur={data.puissance_borne} />
            <Ligne label="Alimentation" valeur={data.phase_installation} />
            <Ligne label="Type de pose" valeur={data.type_pose} />
          </Section>
          <Hr />
          <Section>
            <Text style={{ fontSize: 15, fontWeight: "bold", margin: "12px 0 8px" }}>Détails des travaux réalisés</Text>
            {data.metrage_reel_m != null ? (
              <Text style={{ fontSize: 14, margin: "8px 0" }}>
                <strong>Câble posé :</strong> {data.metrage_reel_m} m (inclus : {data.metrage_inclus_m ?? 5} m)
                {data.supplement_m ? ` — soit ${data.supplement_m} m en plus` : ""}
              </Text>
            ) : null}
            {data.articles?.map((article, index) => (
              <Text key={`${article.libelle}-${index}`} style={{ fontSize: 14, margin: "8px 0" }}>
                • {article.libelle} — {article.quantite.toLocaleString("fr-FR")}{article.unite ? ` ${article.unite}` : ""}
              </Text>
            ))}
            {data.delestage ? <Text style={{ fontSize: 14, margin: "8px 0" }}>Délestage mis en place : oui</Text> : null}
            {data.repartiteur ? <Text style={{ fontSize: 14, margin: "8px 0" }}>Répartiteur / tableau secondaire installé : oui</Text> : null}
            {data.observations ? (
              <Text style={{ fontSize: 14, margin: "12px 0 8px", whiteSpace: "pre-wrap" }}><strong>Observations :</strong> {data.observations}</Text>
            ) : null}
          </Section>
          {data.pv_url ? (
            <>
              <Hr />
              <Section style={{ margin: "16px 0" }}>
                <Text style={{ fontSize: 14, fontWeight: "bold", margin: "8px 0" }}>
                  Procès-verbal de réception signé
                </Text>
                <Link
                  href={data.pv_url}
                  style={{
                    display: "inline-block",
                    backgroundColor: "#00a86b",
                    color: "#ffffff",
                    borderRadius: 8,
                    padding: "12px 20px",
                    fontSize: 15,
                    fontWeight: "bold",
                    textDecoration: "none",
                  }}
                >
                  Consulter et télécharger le PV signé (PDF)
                </Link>
              </Section>
            </>
          ) : null}
          {data.zip_url ? (
            <>
              <Hr />
              <Section style={{ margin: "16px 0" }}>
                <Text style={{ fontSize: 14, fontWeight: "bold", margin: "8px 0" }}>
                  Photos de fin d&apos;intervention
                </Text>
                <Link
                  href={data.zip_url}
                  style={{
                    display: "inline-block",
                    backgroundColor: "#1d4ed8",
                    color: "#ffffff",
                    borderRadius: 8,
                    padding: "12px 20px",
                    fontSize: 15,
                    fontWeight: "bold",
                    textDecoration: "none",
                  }}
                >
                  Télécharger le dossier photos (ZIP)
                </Link>
                <Text style={{ fontSize: 12, color: "#667", margin: "10px 0 0" }}>
                  Un seul fichier contenant toutes les photos du chantier. Lien valable 30 jours.
                </Text>
              </Section>
            </>
          ) : null}
          <Hr />
          <Text style={{ fontSize: 13, color: "#334", margin: "12px 0 0" }}>
            Une question ? {COMPANY.telephone}
          </Text>
          <Text style={{ fontSize: 12, color: "#667", margin: "8px 0 0" }}>
            {COMPANY.raisonSociale} — Qualifications IRVE P1 · P2 · P3 — {COMPANY.siteUrl}
          </Text>
          <Text style={{ fontSize: 12, color: "#667", margin: "8px 0 0" }}>
            Quelqu&apos;un de votre entourage a besoin d&apos;installer ou d&apos;entretenir sa
            borne de recharge ? Merci de partager notre lien : {COMPANY.siteUrl}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export const template: TemplateEntry = {
  component: ChantierTermineEmail,
  displayName: "Chantier terminé — client / partenaire",
  subject: (data) => `Retour de travaux — ${data['client_nom']}`,
  previewData: {
    client_nom: "Cindy JAVAUT",
    adresse: "12 rue des Lilas, 44000 Nantes",
    objet: "Pose borne 7,4 kW",
    partenaire: "Pure Énergies",
    demarre_at: new Date(Date.now() - 185 * 60_000).toISOString(),
    termine_at: new Date().toISOString(),
    duree_min: 185,
    type_intervention: "Installation",
    puissance_borne: "7,4 kW",
    phase_installation: "Monophasé",
    type_pose: "Murale",
    metrage_inclus_m: 5,
    metrage_reel_m: 13,
    supplement_m: 8,
    observations: "Câble tiré dans la gaine existante, borne raccordée et essais conformes.",
    delestage: true,
    repartiteur: true,
    articles: [{ libelle: "Installation de la borne et raccordement", quantite: 1, unite: "forfait" }],
    photos: [{ url: "https://example.com/photo.jpg", libelle: "Borne posée" }],
    zip_url: "https://www.irvetechnologie.fr/api/public/retour/exemple.zip",
  },
};
