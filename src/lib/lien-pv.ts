/** Unsigned client PVs go to the signature page, signed ones to the read-only report. */
export function lienClientPv(base: string, token: string, signatureClient: unknown): string {
  return `${base.replace(/\/$/, '')}/${signatureClient ? 'rapport-donneur' : 'signer-pv'}/${token}`;
}