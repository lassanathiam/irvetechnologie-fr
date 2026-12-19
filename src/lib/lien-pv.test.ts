import { describe, expect, it } from 'bun:test';
import { lienClientPv, equipeClientPv } from './lien-pv';
describe('Envoi du PV au client', () => {
  it('utilise ENSIO pour les chantiers ENSIO ou NCO', () => {
    expect(equipeClientPv('ENSIO SAS')).toBe('ENSIO');
    expect(equipeClientPv('NCO')).toBe('ENSIO');
  });
  it('utilise ICR pour les chantiers ICR', () => {
    expect(equipeClientPv('ICR energy system')).toBe('ICR ENERGY SYSTEM');
  });
  it('réserve IRVE aux chantiers directs', () => {
    expect(equipeClientPv(null)).toBe('IRVE Technologie');
    expect(equipeClientPv('Chantier direct')).toBe('IRVE Technologie');
    expect(equipeClientPv('IRVE Technologie')).toBe('IRVE Technologie');
  });
  it('conserve les autres donneurs d’ordre', () => {
    expect(equipeClientPv('AXIANS')).toBe('AXIANS');
  });
  it('sans signature client, ouvre la signature à distance', () => {
    expect(lienClientPv('https://irvetechnologie.fr/', 'token', null)).toBe('https://irvetechnologie.fr/signer-pv/token');
  });
  it('avec signature client, ouvre le PV consultable', () => {
    expect(lienClientPv('https://irvetechnologie.fr', 'token', 'signature')).toBe('https://irvetechnologie.fr/rapport-donneur/token');
  });
});