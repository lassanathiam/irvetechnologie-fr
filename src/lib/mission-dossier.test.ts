import { describe, it, expect } from 'bun:test';
import { saisieDossierMission } from './mission-dossier';

describe('Saisies partagées des dossiers techniciens',()=>{
  it('reprend les articles du bordereau sans perdre quantités, tarifs ou TS',()=>{
    const article={code:'bord_ensio',libelle:'Câble 5G10',quantite:7,prix_unitaire:3,unite:'m',tes:true};
    expect(saisieDossierMission.parse({retour_articles:[article]}).retour_articles).toEqual([article]);
  });
  it('préserve Oui, Non et les réponses matériel non renseignées',()=>{
    expect(saisieDossierMission.parse({checklist_materiel:{borne:true,parafoudre:false}}).checklist_materiel).toEqual({borne:true,parafoudre:false});
  });
  it('ne permet pas de changer facturation, affectation ou signature',()=>{
    expect(saisieDossierMission.parse({retour_observations:'Travaux partiels',statut_facturation:'paye',mission_technicien_id:'autre',signature_client:null})).toEqual({retour_observations:'Travaux partiels'});
  });
});