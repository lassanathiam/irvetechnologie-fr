import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { FileText, Upload, Loader2, ArrowUpRight, Download, CheckCircle2 } from 'lucide-react';
import { Button } from './ui/button';
import { documentsPartenaire, transmettreDocumentPartenaire, lienDocumentPartenaire, creerPlanningPartenaire, demanderCorrectionPartenaire } from '@/lib/partenaires.functions';
import { TRANSMISSION_STATUTS, transmissionRecevable, dateParisImport } from '@/lib/transmissions-partenaires';
import { lireRdvSansIA } from '@/lib/import-chantier-local';
import { texteFichierSansIA } from '@/lib/fichier-chantier-local';
import type { RdvExtrait } from '@/lib/import-rdv.functions';
import { titreAttachement } from '@/lib/attachement-titre';

export function DocumentsPartenaire({token,session,rubrique,dossiers}:{token:string;session:string;rubrique:'imports'|'documents';dossiers:{id:string;client_nom:string}[]}) {
 const lire=useServerFn(documentsPartenaire), transmettre=useServerFn(transmettreDocumentPartenaire), lien=useServerFn(lienDocumentPartenaire);
 const creer=useServerFn(creerPlanningPartenaire);
 const correction=useServerFn(demanderCorrectionPartenaire);
 const qc=useQueryClient();
 const q=useQuery({queryKey:['documents-partenaire',token],queryFn:()=>lire({data:{token,session}})});
 const [nature,setNature]=useState<'planning'|'fiche'>('planning'), [chantier,setChantier]=useState(''), [commentaire,setCommentaire]=useState(''), [fichier,setFichier]=useState<File|null>(null), [busy,setBusy]=useState(false), [message,setMessage]=useState(''),[error,setError]=useState('');
 const [mode,setMode]=useState<'equipe'|'direct'>('equipe');
 const [lignes,setLignes]=useState<(RdvExtrait & {id:string})[]>([]),[transmissionId,setTransmissionId]=useState<string|null>(null);
 async function demanderCorrection(id:string) {
  const nom=window.prompt('Votre nom pour la demande de correction :');if(!nom) return;
  const commentaire=window.prompt('Quelle correction souhaitez-vous avant de valider ?');if(!commentaire) return;
  setBusy(true);setError('');
  try {await correction({data:{token,session,id,nom,commentaire}});setMessage('Votre demande de correction a été transmise à IRVE.');await qc.invalidateQueries({queryKey:['documents-partenaire',token]});}catch(e){setError(e instanceof Error?e.message:'Envoi impossible.');}finally{setBusy(false);}
 }
 async function lireFichier() {
  if(!fichier) {setError('Choisissez votre planning.');return;}
  setBusy(true);setError('');
  try {const texte=await texteFichierSansIA(fichier);const res=lireRdvSansIA(texte);if(!res.length) throw new Error('Aucune ligne reconnue : ajoutez un rendez-vous manuellement ou laissez IRVE intégrer le document.');setLignes(res.slice(0,100).map(l=>({...l,id:crypto.randomUUID()})));} catch(e){setError(e instanceof Error?e.message:'Lecture impossible.');} finally{setBusy(false);}
 }
 async function creerLignes() {
  if(!transmissionId || !lignes.length) return;
  if(lignes.some(l=>l.client_nom.trim().length<2 || l.adresse.trim().length<3)) {setError('Complétez le nom et l’adresse de chaque rendez-vous.');return;}
  if(!window.confirm(`Créer ${lignes.length} nouveaux rendez-vous ? Les dossiers existants seront conservés sans modification.`)) return;
  setBusy(true);setError('');
  try {const r=await creer({data:{token,session,transmission_id:transmissionId,lignes:lignes.map(l=>({...l,date_debut:l.date_debut?dateParisImport(l.date_debut):null}))}});setMessage(`${r.crees} rendez-vous créé(s) ; ${r.existants} dossier(s) existant(s) conservé(s).`);setLignes([]);setTransmissionId(null);await Promise.all([qc.invalidateQueries({queryKey:['documents-partenaire',token]}),qc.invalidateQueries({queryKey:['espace-partenaire',token]})]);} catch(e){setError(e instanceof Error?e.message:'Création impossible.');} finally{setBusy(false);}
 }
 async function envoyer(e:React.FormEvent<HTMLFormElement>) {
  e.preventDefault(); const form=e.currentTarget; setError('');setMessage('');
  if(!fichier || !transmissionRecevable(nature,fichier.name,fichier.size,chantier || null)) {setError('Choisissez un fichier de 8 Mo maximum et le chantier concerné pour une fiche.');return;}
  setBusy(true);
  try {
   const data_url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('Lecture du fichier impossible.'));r.readAsDataURL(fichier);});
   const r=await transmettre({data:{token,session,id:crypto.randomUUID(),nature,nom:fichier.name,data_url,commentaire,rendezvous_id:chantier || null,mode_integration:mode}});
   if(mode==='direct' && nature==='planning') setTransmissionId(r.id);
   setMessage(mode==='direct' && nature==='planning'?'Original enregistré. Relisez les rendez-vous ci-dessous puis confirmez leur création.':mode==='direct'?'Fiche rattachée au chantier, sans modification de ses informations.':'Document reçu par IRVE. Il reste à vérifier avant son intégration au planning.');setFichier(null);setCommentaire('');form.reset();
   await qc.invalidateQueries({queryKey:['documents-partenaire',token]});
  } catch(e) {setError(e instanceof Error?e.message:'Envoi impossible.');} finally {setBusy(false);}
 }
 async function telecharger(id:string,nature:'fiche'|'transmission') {
  try {window.location.assign(await lien({data:{token,session,id,nature}}));} catch(e) {setError(e instanceof Error?e.message:'Téléchargement impossible.');}
 }
 const euros=(v:number)=>new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'}).format(v);
 return <section className="space-y-5">
  <div><h2 className="text-xl font-bold">{rubrique==='imports'?'Plannings et fiches techniques':'Mes attachements'}</h2><p className="mt-1 text-sm text-muted-foreground">{rubrique==='imports'?'Choisissez de créer les nouveaux rendez-vous après relecture ou de laisser IRVE intégrer vos documents. Les dossiers existants sont conservés.':'Consultez les documents envoyés par IRVE, téléchargez-les et ouvrez leur page de validation.'}</p></div>
  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
  {message && <p role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-primary">{message}</p>}
  {rubrique==='imports' ? <>
   <form onSubmit={e=>void envoyer(e)} className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2">
    <label className="text-sm font-semibold sm:col-span-2">Qui s’occupe de l’intégration ?<select aria-label="Qui s’occupe de l’intégration ?" value={mode} onChange={e=>{setMode(e.target.value==='direct'?'direct':'equipe');setTransmissionId(null);}} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="equipe">Laisser IRVE intégrer</option><option value="direct">Créer les rendez-vous / rattacher la fiche moi-même</option></select><span className="mt-1 block text-xs font-normal text-muted-foreground">Création directe : relisez les lignes avant confirmation. Les dossiers déjà existants restent inchangés.</span></label>
    <label className="text-sm font-semibold">Document à transmettre<select aria-label="Document à transmettre" value={nature} onChange={e=>setNature(e.target.value==='fiche'?'fiche':'planning')} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="planning">Planning d’interventions</option><option value="fiche">Fiche technique de chantier</option></select></label>
    <label className="text-sm font-semibold">Chantier concerné {nature==='planning'?'(facultatif)':''}<select aria-label="Chantier concerné" required={nature==='fiche'} value={chantier} onChange={e=>setChantier(e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="">{nature==='planning'?'Planning de plusieurs chantiers':'Choisir un chantier'}</option>{dossiers.map(d=><option key={d.id} value={d.id}>{d.client_nom}</option>)}</select></label>
    <label className="min-w-0 text-sm font-semibold sm:col-span-2">Fichier original<input aria-label="Fichier original" type="file" accept=".pdf,.xlsx,.csv,.txt,.png,.jpg,.jpeg,.webp" required onChange={e=>{setFichier(e.target.files?.[0] ?? null);setLignes([]);setTransmissionId(null);}} className="mt-2 block w-full min-w-0 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-4 text-sm" /><span className="mt-1 block text-xs font-normal text-muted-foreground">PDF, Excel, CSV, texte ou photo · 8 Mo maximum · sans analyse IA automatique</span></label>
    <label className="text-sm font-semibold sm:col-span-2">Précisions pour IRVE<textarea aria-label="Précisions pour IRVE" value={commentaire} onChange={e=>setCommentaire(e.target.value)} maxLength={2000} rows={3} className="mt-2 w-full rounded-lg border border-border bg-background p-3" placeholder="Semaine concernée, modification de date, accès au chantier…" /></label>
    {mode==='direct' && nature==='planning' && <Button type="button" variant="outline" disabled={busy || !fichier} onClick={()=>void lireFichier()}>Lire le planning gratuitement</Button>}
    <Button disabled={busy} type="submit" className="sm:col-span-2">{busy?<Loader2 className="animate-spin"/>:<Upload/>}{busy?'Transmission…':mode==='direct'?'Enregistrer l’original':'Transmettre à IRVE'}</Button>
   </form>
   {mode==='direct' && nature==='planning' && <section className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5"><h3 className="font-bold">Rendez-vous à relire avant création</h3><p className="text-sm text-muted-foreground">Corrigez les noms, adresses et dates. Les rendez-vous existants seront écartés sans modification. Enregistrez d’abord l’original ci-dessus.</p>{lignes.map((l,i)=><article key={l.id} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2"><label className="text-sm">Client<input aria-label={`Client du rendez-vous ${i+1}`} value={l.client_nom} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,client_nom:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Adresse<input aria-label={`Adresse du rendez-vous ${i+1}`} value={l.adresse} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,adresse:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Code postal et ville<input aria-label={`Ville du rendez-vous ${i+1}`} value={l.cp_ville??''} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,cp_ville:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Date et heure (Paris)<input aria-label={`Date du rendez-vous ${i+1}`} type="datetime-local" value={l.date_debut??''} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,date_debut:e.target.value||null}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><Button variant="ghost" size="sm" onClick={()=>setLignes(ls=>ls.filter(x=>x.id!==l.id))}>Retirer cette ligne</Button></article>)}<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setLignes(ls=>[...ls,{id:crypto.randomUUID(),client_nom:'',adresse:'',cp_ville:null,client_telephone:null,client_email:null,date_debut:null,creneau_fin:null,type:'installation',designation:null,reseau_client:null,numero_dossier:null,notes:null}])}>Ajouter un rendez-vous</Button><Button disabled={busy || !transmissionId || !lignes.length} onClick={()=>void creerLignes()}>Confirmer la création des rendez-vous</Button></div></section>}
   <div className="space-y-3"><h3 className="font-bold">Mes transmissions</h3>{q.isLoading?<p>Chargement…</p>:!q.data?.transmissions.length?<p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Aucun document transmis pour le moment.</p>:q.data.transmissions.map(t=><article key={t.id} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{t.nom}</p><p className="text-xs text-muted-foreground">{t.nature==='planning'?'Planning':'Fiche technique'} · {new Date(t.created_at).toLocaleDateString('fr-FR')}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{TRANSMISSION_STATUTS[t.statut as keyof typeof TRANSMISSION_STATUTS]}</span></div>{t.reponse && <p className="mt-2 text-sm">Réponse IRVE : {t.reponse}</p>}<Button variant="ghost" size="sm" onClick={()=>void telecharger(t.id,'transmission')}><Download/>Télécharger l’original</Button></article>)}</div>
   <div className="space-y-3"><h3 className="font-bold">Fiches disponibles sur mes chantiers</h3>{!q.data?.fiches.length?<p className="text-sm text-muted-foreground">Aucune fiche rattachée pour le moment.</p>:q.data.fiches.map(f=><article key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"><div className="min-w-0"><p className="break-words font-semibold">{f.nom}</p><p className="text-sm text-muted-foreground">{dossiers.find(d=>d.id===f.rendezvous_id)?.client_nom}</p></div><Button variant="outline" onClick={()=>void telecharger(f.id,'fiche')}><Download/>Télécharger</Button></article>)}</div>
  </> : <div className="space-y-3">{q.isLoading?<p>Chargement…</p>:!q.data?.documents.length?<p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">Aucun attachement envoyé pour le moment.</p>:q.data.documents.map(a=><article key={a.id} className="rounded-2xl border border-border bg-card p-5"><div className="flex flex-wrap justify-between gap-3"><div className="min-w-0"><p className="break-words font-bold"><FileText className="mr-2 inline size-4 text-primary"/>{titreAttachement(a)}</p><p className="mt-1 text-sm text-muted-foreground">{new Date(a.date_emission+'T12:00:00').toLocaleDateString('fr-FR')} · {euros(Number(a.total_ht))} HT</p></div><span className="text-sm font-semibold text-primary">{a.statut==='accepte'?'Validé':a.statut==='facture'?'Facturé':a.statut==='refuse'?'Refusé':a.statut==='propose'?'Proposition en attente':a.validation_requise?'À valider':'À consulter'}</span></div>{a.accepted_at && <p className="mt-2 text-sm text-muted-foreground"><CheckCircle2 className="mr-1 inline size-4"/>Validé par {a.signataire_nom} le {new Date(a.accepted_at).toLocaleDateString('fr-FR')}</p>}{a.bon_commande && <p className="mt-2 text-sm">Commande : {a.bon_commande}</p>}<Button className="mt-4" variant="outline" asChild><Link to="/attachement/$token" params={{token:a.public_token}}><ArrowUpRight/>{a.validation_requise && !['accepte','facture','refuse'].includes(a.statut)?'Consulter et valider':'Consulter et télécharger'}</Link></Button>{!['accepte','facture','annule'].includes(a.statut) && <Button variant="ghost" className="mt-4 sm:ml-2" disabled={busy} onClick={()=>void demanderCorrection(a.id)}>Demander une correction</Button>}{a.demande_correction && <p className="mt-3 text-sm text-muted-foreground">Demande transmise : {a.demande_correction}</p>}</article>)}</div>}
 </section>;
}
