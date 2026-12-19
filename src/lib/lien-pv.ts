export const MESSAGE_SIGNATURE_PV = "Lors de notre intervention, nous avons omis de vous faire signer le procès-verbal (PV) de réception des travaux. Pourriez-vous, s’il vous plaît, le signer électroniquement en suivant le lien ci-dessous ? Vous pouvez le consulter et le signer directement depuis votre téléphone, sans créer de compte. Merci pour votre aide et veuillez nous excuser pour cet oubli.";

/** Unsigned client PVs go to the signature page, signed ones to the read-only report. */
export function lienClientPv(base: string, token: string, signatureClient: unknown): string {
  return `${base.replace(/\/$/, '')}/${signatureClient ? 'rapport-donneur' : 'signer-pv'}/${token}`;
}