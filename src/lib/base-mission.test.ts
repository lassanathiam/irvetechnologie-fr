import { describe, expect, it } from 'bun:test';
import { baseMission } from './base-mission';
describe('départ personnel', () => {
  it('place le départ à l’adresse enregistrée', () => {
    expect(baseMission({base_adresse:'Rue du Stade, 44522 Mésanger',base_lat:47.433,base_lng:-1.229})).toEqual({adresse:'Rue du Stade, 44522 Mésanger',lat:47.433,lng:-1.229});
  });
  it('ne crée pas un point pour une adresse introuvable ou absente', () => {
    expect(baseMission({base_adresse:null,base_lat:null,base_lng:null})).toBeNull();
    expect(baseMission({base_adresse:'Adresse incomplète',base_lat:47,base_lng:null})).toBeNull();
  });
});