import { describe, expect, it } from 'bun:test';
import { lienInvitationMission, villeChantier, zoneChantier } from './affectation-zones';

describe('affectation par zone', () => {
  it('regroupe les chantiers du même département', () => {
    expect(zoneChantier('44522 Mésanger')).toBe('44');
    expect(zoneChantier('44000 Nantes')).toBe('44');
    expect(zoneChantier('35000 Rennes')).toBe('35');
  });
  it('n’invente pas une zone pour une adresse sans code postal', () => {
    expect(zoneChantier(null)).toBe('sans-zone');
    expect(zoneChantier('Rennes')).toBe('sans-zone');
  });
  it('conserve les départements ultramarins à trois chiffres', () => {
    expect(zoneChantier('97400 Saint-Denis')).toBe('974');
  });
  it('conserve le nom de la ville', () => {
    expect(villeChantier('44522 Mésanger')).toBe('Mésanger');
  });
});
describe('invitation indépendante', () => {
  it('ouvre le domaine de l’entreprise et la mission, jamais l’aperçu Lovable', () => {
    expect(lienInvitationMission('12345678-1234-4000-8000-123456789abc')).toBe('https://irvetechnologie.fr/mission/12345678-1234-4000-8000-123456789abc');
  });
});