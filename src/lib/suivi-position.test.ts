import { describe, expect, it } from 'bun:test';
import { messageErreurLocalisation, suivrePosition, type PositionPartagee } from './suivi-position';

function scenario(envoyer?: (p: PositionPartagee | null) => Promise<unknown>) {
  let succes!: PositionCallback;
  let erreur!: PositionErrorCallback;
  let tick!: () => void;
  const envois: (PositionPartagee | null)[] = [];
  const affichees: (PositionPartagee | null)[] = [];
  const erreurs: string[] = [];
  let coupe = false, confirme = 0;
  const stop = suivrePosition({
    gps: {watchPosition: (ok, ko) => { succes = ok; erreur = ko!; return 7; }, clearWatch: () => { coupe = true; }},
    envoyer: async p => { envois.push(p); return envoyer?.(p); },
    afficher: p => affichees.push(p), confirmer: () => { confirme++; }, erreur: e => erreurs.push(e),
    programmer: action => { tick = action; return () => { tick = () => {}; }; },
  });
  return {stop, tick: () => tick(), gps: (lat=47,lng=-1) => succes({coords:{latitude:lat,longitude:lng}} as GeolocationPosition), refuse: () => erreur({code:1} as GeolocationPositionError), envois, affichees, erreurs, coupe: () => coupe, confirme: () => confirme};
}
const finirEnvoi = async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
describe('Partage volontaire de position', () => {
  it('envoie immédiatement et renouvelle même lorsque le technicien ne bouge pas', async () => {
    const s = scenario(); s.gps(); await finirEnvoi();
    expect(s.envois).toEqual([{lat:47,lng:-1}]); expect(s.confirme()).toBe(1);
    s.tick(); await finirEnvoi(); expect(s.envois.length).toBe(2);
    s.gps(48,-2); s.tick(); await finirEnvoi(); expect(s.envois[2]).toEqual({lat:48,lng:-2});
    await s.stop(); expect(s.envois.at(-1)).toBeNull(); expect(s.affichees.at(-1)).toBeNull(); expect(s.coupe()).toBe(true);
  });
  it('supprime après une écriture déjà partie, sans partage réactivé après arrêt', async () => {
    let terminer!: () => void;
    const s = scenario(p => p ? new Promise<void>(ok => { terminer=ok; }) : Promise.resolve());
    s.gps(); await finirEnvoi(); const arret=s.stop();
    expect(s.envois.length).toBe(1); terminer(); await arret;
    s.gps(); s.tick(); await finirEnvoi(); expect(s.envois).toEqual([{lat:47,lng:-1},null]); expect(s.confirme()).toBe(0);
  });
  it('explique le refus GPS et ne prétend pas partager sans confirmation', async () => {
    const s=scenario(); s.refuse(); expect(s.erreurs).toEqual([messageErreurLocalisation(1)]); expect(s.envois).toEqual([]); expect(s.confirme()).toBe(0); await s.stop();
  });
  it('signale un échec d’enregistrement au lieu d’afficher une réussite', async () => {
    const s=scenario(async () => { throw new Error('Partage indisponible.'); }); s.gps(); await finirEnvoi();
    expect(s.erreurs).toEqual(['Partage indisponible.']); expect(s.confirme()).toBe(0); await s.stop();
  });
});
it('utilise la localisation réseau si le GPS précis ne répond pas, sans confirmer avant la sauvegarde', async () => {
  let erreurGps!: PositionErrorCallback;
  const envois:(PositionPartagee|null)[]=[];
  let confirme=0;
  const stop=suivrePosition({
    gps:{watchPosition:(_ok,ko)=>{erreurGps=ko!;return 1;},clearWatch:()=>{},getCurrentPosition:(ok,_ko,opts)=>{expect(opts?.enableHighAccuracy).toBe(false);ok({coords:{latitude:47.2,longitude:-1.5}} as GeolocationPosition);}},
    envoyer:async p=>{envois.push(p);},afficher:()=>{},confirmer:()=>{confirme++;},erreur:()=>{throw new Error('Le secours GPS aurait dû réussir');},programmer:()=>()=>{},
  });
  erreurGps({code:3} as GeolocationPositionError);await finirEnvoi();
  expect(envois).toEqual([{lat:47.2,lng:-1.5}]);expect(confirme).toBe(1);await stop();
});
