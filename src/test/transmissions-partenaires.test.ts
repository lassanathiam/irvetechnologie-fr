import { describe, expect, it } from 'bun:test';
import { choixTransmissionValide, notificationEquipeTransmission } from '@/lib/transmissions-partenaires';

describe('planning interne du partenaire', () => {
  it('ne demande aucune action à IRVE pour un planning interne', () => {
    expect(notificationEquipeTransmission(true)).toBe(false);
    expect(notificationEquipeTransmission(false)).toBe(true);
  });

  it('réserve le planning interne à une création directe de rendez-vous', () => {
    expect(choixTransmissionValide('planning', 'direct', true)).toBe(true);
    expect(choixTransmissionValide('fiche', 'direct', true)).toBe(false);
    expect(choixTransmissionValide('planning', 'equipe', true)).toBe(false);
  });
});
