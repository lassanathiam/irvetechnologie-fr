import { describe, expect, it } from 'bun:test';
import { lienClientPv } from './lien-pv';
describe('Envoi du PV au client', () => {
  it('sans signature client, ouvre la signature à distance', () => {
    expect(lienClientPv('https://irvetechnologie.fr/', 'token', null)).toBe('https://irvetechnologie.fr/signer-pv/token');
  });
  it('avec signature client, ouvre le PV consultable', () => {
    expect(lienClientPv('https://irvetechnologie.fr', 'token', 'signature')).toBe('https://irvetechnologie.fr/rapport-donneur/token');
  });
});