export const MESSAGE_SIGNATURE_PV = "Lors de notre intervention, nous avons omis de vous faire signer le procès-verbal (PV) de réception des travaux. Pourriez-vous, s’il vous plaît, le signer électroniquement en suivant le lien ci-dessous ? Vous pouvez le consulter et le signer directement depuis votre téléphone, sans créer de compte. Merci pour votre aide et veuillez nous excuser pour cet oubli.";

export function equipeClientPv(donneur: string | null | undefined): string {
  const nom = (donneur ?? '').trim();
  const cle = nom.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  if (/\b(ENSIO|NCO)\b/.test(cle)) return 'ENSIO';
  if (/\bICR\b/.test(cle)) return 'ICR ENERGY SYSTEM';
  if (!cle || /^(DIRECT|CHANTIER DIRECT|VENTE DIRECTE)$/.test(cle) || /\bIRVE\b/.test(cle) || cle === 'BORNE DE L OUEST') return 'IRVE Technologie';
  return nom;
}

export function messageClientPv(nom: string, url: string, signatureDemandee: boolean, equipe: string): string {
  const message = signatureDemandee ? MESSAGE_SIGNATURE_PV : 'Voici votre PV de réception signé :';
  return `Bonjour ${nom},\n\n${message}\n\n${url}\n\nCordialement,\nL’équipe ${equipeClientPv(equipe)}`;
}

/** Unsigned client PVs go to the signature page, signed ones to the read-only report. */
export function lienClientPv(base: string, token: string, signatureClient: unknown): string {
  return `${base.replace(/\/$/, '')}/${signatureClient ? 'rapport-donneur' : 'signer-pv'}/${token}`;
}