import { useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { dossierTerminePartenaire } from '@/lib/partenaires.functions';
import { AttachementPrint } from './AttachementPrint';
import { RapportDonneurDoc } from './RapportDonneurDoc';
import { RapportOriginalDoc } from './RapportOriginalDoc';
import { RapportDocument } from './RapportDocument';
import { creerFacturePdf } from '@/lib/facture-pdf';
import { creerPdfAttachements, enregistrerPdfAttachements } from '@/lib/pdf-attachements';
import { creerElementPdf } from '@/lib/pdf-download';
import { creerPvPdf } from './TelechargerPv';
import { nomDossier } from '@/lib/bloc-dossiers';
import type { Json } from '@/integrations/supabase/types';
import { lignesDetailsTravaux } from '@/lib/dossier-partenaire';

function valeursPv(raw:Json): Record<string,string|boolean|null> {
 if(!raw || typeof raw!=='object' || Array.isArray(raw))return {};
 return Object.fromEntries(Object.entries(raw).filter((entry):entry is [string,string|boolean|null]=>typeof entry[1]==='string'||typeof entry[1]==='boolean'||entry[1]===null));
}
export function TelechargerDossiersPartenaire({ids,token,session,groupe=false}:{ids:string[];token:string;session:string;groupe?:boolean}) {
 const lire=useServerFn(dossierTerminePartenaire);
 const [mode,setMode]=useState<'complet'|'attachements'|'factures'>('complet'); const [busy,setBusy]=useState('');
 const [erreur,setErreur]=useState(''); const [pret,setPret]=useState<{blob:Blob;nom:string;selection:string}|null>(null);
 const [rendu,setRendu]=useState<ReactNode>(null); const stage=useRef<HTMLDivElement>(null);
 async function monter(node:ReactNode):Promise<HTMLElement> {
  setRendu(node);
  await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
  await document.fonts.ready;
  if(!stage.current)throw new Error('Préparation indisponible.');
  await Promise.all(Array.from(stage.current.querySelectorAll('img')).map(i=>i.decode()));
  return stage.current;
 }
 async function preparer() {
  setErreur('');setPret(null);
  if(ids.length>20){setErreur('Sélectionnez au maximum 20 chantiers par téléchargement.');return;}
  try {
   const {default:JSZip}=await import('jszip');const zip=new JSZip();let taille=0;
   for(const [index,id] of [...new Set(ids)].entries()) {
    setBusy(`Préparation ${index+1}/${ids.length}…`);
    const d=await lire({data:{token,session,rendezvous_id:id,contenu:mode}});
    const dossier=nomDossier(`${index+1}-${id.slice(0,8)}`,d.rdv.client_nom);
    const inventaire=[`Chantier : ${d.rdv.client_nom}`,`Adresse : ${d.rdv.adresse} ${d.rdv.cp_ville??''}`,`Technicien : ${d.rdv.technicien??'Non affecté'}`,`Documents disponibles à la date du téléchargement. Aucun document ni paiement n’est créé par cet export.`];
    if(!d.attachements.length)inventaire.push('Attachement : non disponible (ou non envoyé).');
    if(!d.factures.length)inventaire.push('Facture : non disponible (ou non émise).');
    if(!d.pvs.length&&!d.cri&&!d.rapports.length)inventaire.push('PV / rapport : non disponible.');
    if(mode!=='factures')for(const a of d.attachements) {
     const root=await monter(<AttachementPrint doc={a.doc} items={a.items}/>);
     const el=root.querySelector<HTMLElement>('.print-doc');if(!el)throw new Error('Attachement indisponible.');
     const pdf=await creerPdfAttachements([el]);const nom=`Attachement_${nomDossier(a.doc.numero,'')}.pdf`;
     zip.file(`${dossier}/Attachements/${nom}`,pdf);zip.file(`Tous_les_attachements/${nom}`,pdf);inventaire.push(nom);
    }
    if(mode!=='attachements')for(const f of d.factures) {
     const pdf=await creerFacturePdf(f.doc,f.items);const nom=`Facture_${nomDossier(f.doc.numero,'')}.pdf`;
     zip.file(`${dossier}/Factures/${nom}`,pdf);zip.file(`Toutes_les_factures/${nom}`,pdf);inventaire.push(nom);
    }
    if(mode==='complet') {
     const details=lignesDetailsTravaux(d.rdv);
     if('commentairesPhotos' in d && d.commentairesPhotos) {
      details.push('', 'Commentaires des photos :');
      for(const photo of d.commentairesPhotos) if(photo.legende) details.push(`${photo.categorie} : ${photo.legende}`);
     }
     const {jsPDF}=await import('jspdf');const suivi=new jsPDF();
     suivi.setFontSize(16);suivi.text('Détails des travaux — IRVE Technologie',14,18);suivi.setFontSize(10);
     let y=28;for(const ligne of details)for(const texte of suivi.splitTextToSize(ligne.replace('•','-'),180)){if(y>280){suivi.addPage();y=18;}suivi.text(texte,14,y);y+=5;}
     zip.file(`${dossier}/Details_des_travaux.pdf`,suivi.output('blob'));
     zip.file(`${dossier}/Details_des_travaux.txt`,details.join('\n'));
     for(const [n,f] of d.fichiers.entries()) {
      const r=await fetch(f.url);if(!r.ok)throw new Error('Une pièce est indisponible. Relancez la préparation.');
      const b=await r.blob();taille+=b.size;if(taille>150*1024*1024)throw new Error('Ces dossiers dépassent 150 Mo. Téléchargez moins de chantiers à la fois.');
      const nom=f.nom.split(/[\\/]/).pop()?.replace(/[^\p{L}\d._ -]/gu,'-')||'piece';
      zip.file(`${dossier}/${f.rubrique}/${n+1}-${nom}`,b);inventaire.push(`${f.rubrique} : ${nom}`);
     }
     for(const pv of d.pvs) {
      const props={structure:pv.modele.structure,valeurs:valeursPv(pv.valeurs),signatureClient:pv.signature_client,signatureTechnicien:pv.signature_technicien};
      const root=await monter(props.structure.original?<RapportOriginalDoc {...props}/>:<RapportDonneurDoc {...props} logo={pv.modele.logo_data} donneur={pv.modele.donneur_ordre} signataireNom={pv.signataire_nom} technicien={pv.technicien} signedAt={pv.signed_at}/>);
      zip.file(`${dossier}/PV/PV_${pv.id}.pdf`,await creerPvPdf(root));inventaire.push(`PV : ${pv.modele.nom}`);
     }
     if(d.cri) {
      const {genererCriTotalPdf}=await import('@/lib/cri-total-pdf');
      const valeurs=Object.fromEntries(Object.entries(valeursPv(d.cri.valeurs)).map(([k,v])=>[k,String(v??'')]));
      zip.file(`${dossier}/PV/PV_TotalEnergies.pdf`,await genererCriTotalPdf({rdv:d.rdv,valeurs,photos:d.photosCri,signatureClient:d.cri.signature_client,signatureTechnicien:d.cri.signature_technicien,dateCloture:d.rdv.termine_at??d.rdv.date_debut}));inventaire.push('PV TotalEnergies');
     }
     for(const r of d.rapports) {
      const root=await monter(<RapportDocument rapport={r.rapport} photoUrls={r.photoUrls} publicView/>);
      const el=root.querySelector<HTMLElement>('.print-sheet');if(!el)throw new Error('Rapport indisponible.');
      zip.file(`${dossier}/Rapports/Rapport_${nomDossier(r.rapport.numero,'')}.pdf`,await creerElementPdf(el));inventaire.push(`Rapport ${r.rapport.numero}`);
     }
    }
    zip.file(`${dossier}/Contenu_du_dossier.txt`,inventaire.join('\n'));
   }
   setBusy('Création du fichier ZIP…');setRendu(null);
   setPret({blob:await zip.generateAsync({type:'blob',compression:'STORE'}),nom:`chantiers-${mode}-${ids.length}-${new Date().toISOString().slice(0,10)}.zip`,selection:ids.join(',')});
  } catch(e){setErreur(e instanceof Error?e.message:'Téléchargement impossible. Réessayez.');}
  finally{setBusy('');setRendu(null);}
 }
 return <div className="space-y-2">
  <div className="flex flex-wrap items-center gap-2">
   {groupe&&<label className="text-sm">Documents à télécharger<select aria-label="Documents à télécharger" value={mode} disabled={!!busy} onChange={e=>{setMode(e.target.value==='factures'?'factures':e.target.value==='attachements'?'attachements':'complet');setPret(null);}} className="ml-2 min-h-11 rounded-lg border border-border bg-background px-2"><option value="complet">Dossiers complets</option><option value="attachements">Attachements uniquement</option><option value="factures">Factures uniquement</option></select></label>}
   <Button type="button" size="sm" variant="outline" disabled={!ids.length||!!busy} onClick={()=>void preparer()}>{busy?<Loader2 className="animate-spin"/>:<Download/>}{busy|| (groupe?`Préparer la sélection (${ids.length})`:'Préparer le dossier complet')}</Button>
   {pret&&pret.selection===ids.join(',')&&!busy&&<Button type="button" size="sm" onClick={()=>enregistrerPdfAttachements(pret.blob,pret.nom)}><Download/>Télécharger le ZIP</Button>}
  </div>
  {erreur&&<p role="alert" className="text-sm text-destructive">{erreur}</p>}
  {pret&&pret.selection===ids.join(',')&&!busy&&<p className="text-xs text-muted-foreground">Dossier prêt. Cliquez sur « Télécharger le ZIP ». Les pièces absentes sont indiquées dans le récapitulatif.</p>}
  <div ref={stage} className="attachment-export-stage" aria-hidden="true">{rendu}</div>
 </div>;
}