import { describe, it, expect } from 'bun:test';
import { destinatairesUniques } from './fin-chantier-email.server';

describe('Destinataires de fin de chantier', () => {
  it('ajoute la copie du technicien une seule fois, sans doublon ni adresse vide', () => {
    expect(destinatairesUniques(['jerome@ensio.fr', 'Antoni@ensio.fr', null, 'contacts@irvetechnologie.fr', 'contact.mrpro441@gmail.com', ' ANTONI@ensio.fr ', '']))
      .toEqual(['jerome@ensio.fr', 'Antoni@ensio.fr', 'contacts@irvetechnologie.fr', 'contact.mrpro441@gmail.com']);
  });
  it('n\'ajoute rien quand le technicien n\'a pas d\'adresse de copie', () => {
    expect(destinatairesUniques(['a@b.fr', undefined])).toEqual(['a@b.fr']);
  });
});
