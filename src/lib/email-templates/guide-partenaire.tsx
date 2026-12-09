import { Body, Container, Head, Heading, Html, Link, Preview, Text } from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { COMPANY } from "../company";

function GuidePartenaire({ nom, partenaire, url }: { nom: string; partenaire: string; url: string }) {
  const titre = { fontSize: "16px", marginBottom: "6px" } as const;
  const texte = { fontSize: "14px", lineHeight: "22px", marginTop: 0 } as const;
  return <Html lang="fr"><Head /><Preview>Votre accès {partenaire} et le tutoriel de la plateforme</Preview>
    <Body style={{ backgroundColor: "#f8fafc", color: "#0f172a", fontFamily: "Arial, sans-serif" }}><Container style={{ backgroundColor: "#ffffff", padding: "28px", maxWidth: "620px" }}>
      <Heading as="h1" style={{ fontSize: "24px" }}>Votre espace {partenaire}</Heading>
      <Text style={texte}>Bonjour {nom},</Text>
      <Text style={texte}>Voici votre lien privé pour accéder à la plateforme de gestion des chantiers {partenaire}. Le lien suffit pour ouvrir votre espace : aucun code ne vous sera demandé.</Text>
      <p style={{ textAlign: "center", margin: "24px 0" }}><Link href={url} style={{ display: "inline-block", padding: "15px 24px", backgroundColor: "#059669", color: "#ffffff", borderRadius: "8px", fontWeight: "bold", textDecoration: "none" }}>Ouvrir la plateforme {partenaire}</Link></p>
      <Heading as="h2" style={titre}>1. Ouvrir un dossier</Heading>
      <Text style={texte}>Dans <strong>Planning → Chantiers planifiés</strong>, la carte affiche le client, ses coordonnées et le créneau. Cliquez sur <strong>Ouvrir le dossier</strong> pour les photos, le matériel et les montants.</Text>
      <Heading as="h2" style={titre}>2. Gérer les fiches techniques</Heading>
      <Text style={texte}>Sur chaque chantier, <strong>Ajouter une fiche technique</strong> permet de joindre un document. Cliquez ensuite sur son nom pour l’ouvrir. La rubrique <strong>Imports</strong> permet aussi d’ajouter plusieurs fiches à la fois.</Text>
      <Heading as="h2" style={titre}>3. Créer votre planning interne</Heading>
      <Text style={texte}>Utilisez <strong>Planning → Nouveau dossier → Chantier interne</strong>, ou <strong>Imports → Planning interne · mon équipe</strong> pour plusieurs rendez-vous. Ils restent autonomes et hors facturation IRVE.</Text>
      <Heading as="h2" style={titre}>4. Inviter et affecter vos techniciens</Heading>
      <Text style={texte}>Dans <strong>Équipe</strong>, invitez chaque technicien et transmettez-lui son lien par WhatsApp ou en le copiant. Affectez ensuite ses chantiers depuis <strong>Planning → Chantiers planifiés</strong> ou depuis <strong>Équipe</strong>.</Text>
      <Text style={{ ...texte, marginTop: "22px" }}>Le tutoriel complet est également disponible dans la rubrique <strong>Tutoriel</strong> de votre espace.</Text>
      <Text style={{ ...texte, marginTop: "24px" }}>Gardez ce lien privé et ne le partagez qu’avec les personnes autorisées.</Text>
      <Text style={{ ...texte, marginTop: "20px" }}>{COMPANY.raisonSociale} — Borne de l’Ouest<br />{COMPANY.qualifications}<br />{COMPANY.telephone} · {COMPANY.email}</Text>
    </Container></Body>
  </Html>;
}

export const template = { component: GuidePartenaire, subject: (d: Record<string, string>) => `Votre accès ${d["partenaire"]} — lien et tutoriel`, displayName: "Guide et accès partenaire", previewData: { nom: "Anaïs", partenaire: "ICR ENERGY SYSTEM", url: "https://irvetechnologie.fr" } } satisfies TemplateEntry;
