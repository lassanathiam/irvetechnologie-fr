import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { Upload, Loader2, Download } from 'lucide-react';
import { Button } from './ui/button';
import { documentsPartenaire, transmettreDocumentPartenaire, lienDocumentPartenaire, creerPlanningPartenaire, demanderCorrectionPartenaire, lireDepotPartenaire } from '@/lib/partenaires.functions';
import { TRANSMISSION_STATUTS, transmissionRecevable, dateParisImport, libelleNature } from '@/lib/transmissions-partenaires';
import { lireRdvSansIA } from '@/lib/import-chantier-local';
import { texteFichierSansIA, allegerPhoto } from '@/lib/fichier-chantier-local';
import type { RdvExtrait } from '@/lib/import-rdv.functions';
import { FichesPartenaire } from './FichesPartenaire';
import { AttachementsPartenaireBoard } from './AttachementsPartenaireBoard';

export function DocumentsPartenaire({token,session,rubrique,dossiers}:{token:string;session:string;rubrique:'imports'|'documents';dossiers:{id:string;client_nom:string}[]}) {
 const lire=useServerFn(documentsPartenaire), transmettre=useServerFn(transmettreDocumentPartenaire), lien=useServerFn(lienDocumentPartenaire);
 const creer=useServerFn(creerPlanningPartenaire), lireDepot=useServerFn(lireDepotPartenaire);
 const correction=useServerFn(demanderCorrectionPartenaire);
 const qc=useQueryClient();
 const q=useQuery({queryKey:['documents-partenaire',token,session],queryFn:()=>lire({data:{token,session}}),refetchOnMount:'always',refetchOnWindowFocus:'always'});
 const [nature,setNature]=useState<'planning'|'fiche'|'commande'>('planning'), [chantier,setChantier]=useState(''), [commentaire,setCommentaire]=useState(''), [fichier,setFichier]=useState<File|null>(null), [busy,setBusy]=useState(false), [message,setMessage]=useState(''),[error,setError]=useState('');
 const [mode,setMode]=useState<'equipe'|'direct'|'interne'>('equipe');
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
  try {const texte=await texteFichierSansIA(fichier);const res=lireRdvSansIA(texte);if(!res.length) throw new Error('Aucun rendez-vous reconnu sur ce document. Appuyez quand même sur « Enregistrer et lire le planning » : l’original sera gardé et vous pourrez ajouter les rendez-vous à la main.');setLignes(res.slice(0,100).map(l=>({...l,id:crypto.randomUUID()})));} catch(e){setError(e instanceof Error?e.message:'Lecture impossible.');} finally{setBusy(false);}
 }
 async function creerLignes() {
  if(!transmissionId || !lignes.length) return;
  if(lignes.some(l=>l.client_nom.trim().length<2 || l.adresse.trim().length<3)) {setError('Complétez le nom et l’adresse de chaque rendez-vous.');return;}
  if(!window.confirm(`Créer ${lignes.length} nouveaux rendez-vous ? Les dossiers existants seront conservés sans modification.`)) return;
  setBusy(true);setError('');
  try {const r=await creer({data:{token,session,transmission_id:transmissionId,lignes:lignes.map(l=>({...l,date_debut:l.date_debut?dateParisImport(l.date_debut):null}))}});setMessage(`${r.crees} rendez-vous créé(s) ; ${r.existants} dossier(s) existant(s) conservé(s).${mode==='interne'?' Ouvrez « Équipe » pour affecter chaque chantier à l’un de vos techniciens.':''}`);setLignes([]);setTransmissionId(null);await Promise.all([qc.invalidateQueries({queryKey:['documents-partenaire',token]}),qc.invalidateQueries({queryKey:['espace-partenaire',token]}),qc.invalidateQueries({queryKey:['equipe-partenaire',token]})]);} catch(e){setError(e instanceof Error?e.message:'Création impossible.');} finally{setBusy(false);}
 }
 async function envoyer(e:React.FormEvent<HTMLFormElement>) {
  e.preventDefault(); const form=e.currentTarget; setError('');setMessage('');
  if(!fichier) {setError('Choisissez un fichier.');return;}
  const original=fichier;
  setBusy(true);
  try {
   // Les photos de téléphone sont allégées avant l’envoi : elles ne sont plus refusées pour leur poids.
   const fichier=await allegerPhoto(original);
   if(!transmissionRecevable(nature,fichier.name,fichier.size,chantier || null)) throw new Error(nature==='fiche' && !chantier?'Choisissez le chantier concerné par cette fiche.':'Ce fichier ne peut pas être envoyé : PDF, Excel, CSV, texte ou photo, 8 Mo maximum.');
   const data_url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(new Error('Lecture du fichier impossible.'));r.readAsDataURL(fichier);});
   const r=await transmettre({data:{token,session,id:crypto.randomUUID(),nature,nom:fichier.name,data_url,commentaire,rendezvous_id:chantier || null,mode_integration:mode==='equipe'?'equipe':'direct',interne:mode==='interne'}});
   // Création directe : le planning est lu tout de suite, sans étape à part, pour ne jamais perdre le fichier choisi.
   let lues=lignes.length;
   if(mode!=='equipe' && nature==='planning') {
    setTransmissionId(r.id);
    if(!lues) { try {const res=lireRdvSansIA(await texteFichierSansIA(fichier)).slice(0,100);lues=res.length;setLignes(res.map(l=>({...l,id:crypto.randomUUID()})));} catch {lues=0;} }
   }
   // Document confié à IRVE : il est lu tout de suite, sans attendre l'équipe. Un échec de lecture ne remet jamais le dépôt en cause.
   if(mode==='equipe' && nature!=='commande') {
    const texte=/\.(xlsx|xls|ods)$/i.test(fichier.name)?await texteFichierSansIA(fichier).catch(()=>null):null;
    void lireDepot({data:{token,session,id:r.id,texte:texte?texte.slice(0,200_000):null}}).catch(()=>null).finally(()=>void qc.invalidateQueries({queryKey:['documents-partenaire',token]}));
   }
   setMessage(mode!=='equipe' && nature==='planning'?(lues?`Original enregistré · ${lues} rendez-vous lu(s). Relisez-les ci-dessous puis confirmez leur création.`:`Original bien enregistré. La lecture automatique n’a pas reconnu de rendez-vous : ajoutez-les ci-dessous avec « Ajouter un rendez-vous ».${mode==='interne'?' Aucun document n’est transmis à IRVE pour intégration.':' Vous pouvez aussi laisser IRVE l’intégrer.'}`):mode==='direct'?'Fiche rattachée au chantier, sans modification de ses informations.':nature==='commande'?'Bon de commande reçu par IRVE. Il sera rapproché du chantier et de sa facture.':'Document reçu par IRVE. Il est lu automatiquement : le résultat apparaîtra dans « Mes transmissions » dans un instant.');setFichier(null);setCommentaire('');form.reset();
   await qc.invalidateQueries({queryKey:['documents-partenaire',token]});
  } catch(e) {setError(e instanceof Error?e.message:'Envoi impossible.');} finally {setBusy(false);}
 }
 async function telecharger(id:string,nature:'fiche'|'transmission') {
  try {window.location.assign(await lien({data:{token,session,id,nature}}));} catch(e) {setError(e instanceof Error?e.message:'Téléchargement impossible.');}
 }
 return <section className="space-y-5">
  <div><h2 className="text-xl font-bold">{rubrique==='imports'?'Plannings et fiches techniques':'Mes finances'}</h2><p className="mt-1 text-sm text-muted-foreground">{rubrique==='imports'?'Choisissez de créer les nouveaux rendez-vous après relecture ou de laisser IRVE intégrer vos documents. Les dossiers existants sont conservés.':'De la validation au paiement : retrouvez chaque attachement dans sa colonne, avec le suivi de sa facture.'}</p></div>
  {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
  {message && <p role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-primary">{message}</p>}
  {rubrique==='imports' ? <>
   <FichesPartenaire token={token} session={session} candidats={q.data?.candidats??[]} avecFiche={new Set((q.data?.fiches??[]).map(f=>f.rendezvous_id))}/>
   <form onSubmit={e=>void envoyer(e)} className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2">
    <label className="text-sm font-semibold sm:col-span-2">Que souhaitez-vous faire ?<select aria-label="Que souhaitez-vous faire ?" value={mode} onChange={e=>{const valeur=e.target.value;setMode(valeur==='interne'?'interne':valeur==='direct'?'direct':'equipe');setTransmissionId(null);setLignes([]);}} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="equipe">Transmettre à IRVE pour intégration</option>{nature!=='commande' && <option value="direct">Créer des rendez-vous confiés à IRVE</option>}{nature==='planning' && <option value="interne">Planning interne · mon équipe</option>}</select><span className="mt-1 block text-xs font-normal text-muted-foreground">{mode==='interne'?'Vos rendez-vous internes n’arrivent pas dans la boîte de réception IRVE et restent hors facturation IRVE. Vous les affectez ensuite dans « Équipe ».':nature==='commande'?'Votre bon de commande arrive directement chez IRVE, qui le rapproche du chantier et de sa facture.':mode==='equipe'?'IRVE reçoit votre document et le lit automatiquement à son arrivée : un planning crée ses rendez-vous, une fiche est rangée sur son chantier.':'Création directe : relisez les lignes avant confirmation. Les dossiers déjà existants restent inchangés.'}</span></label>
    <label className="text-sm font-semibold">Document à transmettre<select aria-label="Document à transmettre" value={nature} onChange={e=>{const valeur=e.target.value==='fiche'?'fiche':e.target.value==='commande'?'commande':'planning';setNature(valeur);if(valeur==='commande')setMode('equipe');else if(valeur==='fiche'&&mode==='interne')setMode('direct');setTransmissionId(null);setLignes([]);}} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="planning">Planning d’interventions</option><option value="fiche">Fiche technique de chantier</option><option value="commande">Bon de commande</option></select></label>
    <label className="text-sm font-semibold">Chantier concerné {nature!=='fiche'?'(facultatif)':''}<select aria-label="Chantier concerné" required={nature==='fiche'} value={chantier} onChange={e=>setChantier(e.target.value)} className="mt-2 w-full rounded-lg border border-border bg-background p-3"><option value="">{nature==='planning'?'Planning de plusieurs chantiers':nature==='commande'?'Commande de plusieurs chantiers':'Choisir un chantier'}</option>{dossiers.map(d=><option key={d.id} value={d.id}>{d.client_nom}</option>)}</select></label>
    <label className="min-w-0 text-sm font-semibold sm:col-span-2">Fichier original<input aria-label="Fichier original" type="file" accept=".pdf,.xlsx,.xls,.ods,.csv,.txt,.png,.jpg,.jpeg,.webp,image/*,application/pdf" required onChange={e=>{setFichier(e.target.files?.[0] ?? null);setLignes([]);setTransmissionId(null);}} className="mt-2 block w-full min-w-0 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-4 text-sm" /><span className="mt-1 block text-xs font-normal text-muted-foreground">PDF, Excel, CSV, texte ou photo · les photos de téléphone sont allégées automatiquement</span></label>
    <label className="text-sm font-semibold sm:col-span-2">{mode==='interne'?'Précisions sur le planning':'Précisions pour IRVE'}<textarea aria-label={mode==='interne'?'Précisions sur le planning':'Précisions pour IRVE'} value={commentaire} onChange={e=>setCommentaire(e.target.value)} maxLength={2000} rows={3} className="mt-2 w-full rounded-lg border border-border bg-background p-3" placeholder="Semaine concernée, modification de date, accès au chantier…" /></label>
    {mode!=='equipe' && nature==='planning' && <Button type="button" variant="outline" disabled={busy || !fichier} onClick={()=>void lireFichier()}>Lire le planning gratuitement</Button>}
    <Button disabled={busy} type="submit" className="sm:col-span-2">{busy?<Loader2 className="animate-spin"/>:<Upload/>}{busy?'Enregistrement…':mode!=='equipe' && nature==='planning'?'Enregistrer et lire le planning':mode==='direct'?'Enregistrer l’original':'Transmettre à IRVE'}</Button>
   </form>
   {mode!=='equipe' && nature==='planning' && <section className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5"><h3 className="font-bold">Rendez-vous à relire avant création</h3><p className="text-sm text-muted-foreground">Corrigez les noms, adresses et dates. Les rendez-vous existants seront écartés sans modification. Choisissez votre fichier puis « Enregistrer et lire le planning ».</p>{lignes.map((l,i)=><article key={l.id} className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2"><label className="text-sm">Client<input aria-label={`Client du rendez-vous ${i+1}`} value={l.client_nom} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,client_nom:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Adresse<input aria-label={`Adresse du rendez-vous ${i+1}`} value={l.adresse} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,adresse:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Code postal et ville<input aria-label={`Ville du rendez-vous ${i+1}`} value={l.cp_ville??''} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,cp_ville:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Date et heure de début (Paris)<input aria-label={`Date du rendez-vous ${i+1}`} type="datetime-local" value={l.date_debut??''} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,date_debut:e.target.value||null}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><label className="text-sm">Heure de fin<input aria-label={`Heure de fin du rendez-vous ${i+1}`} type="time" value={l.creneau_fin??''} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,creneau_fin:e.target.value||null}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"/></label><Button variant="ghost" size="sm" onClick={()=>setLignes(ls=>ls.filter(x=>x.id!==l.id))}>Retirer cette ligne</Button></article>)}<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={()=>setLignes(ls=>[...ls,{id:crypto.randomUUID(),client_nom:'',adresse:'',cp_ville:null,client_telephone:null,client_email:null,date_debut:null,creneau_fin:null,type:'installation',designation:null,reseau_client:null,numero_dossier:null,notes:null}])}>Ajouter un rendez-vous</Button><Button disabled={busy || !transmissionId || !lignes.length} onClick={()=>void creerLignes()}>Confirmer la création des rendez-vous</Button></div></section>}
   <div className="space-y-3"><h3 className="font-bold">Mes transmissions</h3>{q.isLoading?<p>Chargement…</p>:!q.data?.transmissions.length?<p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">Aucun document transmis pour le moment.</p>:q.data.transmissions.map(t=><article key={t.id} className="rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="break-words font-semibold">{t.nom}</p><p className="text-xs text-muted-foreground">{libelleNature(t.nature)} · {new Date(t.created_at).toLocaleDateString('fr-FR')}</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{t.interne_partenaire?(t.statut==='traite'?'Planning interne importé':'Planning interne à confirmer'):t.nature==='fiche'&&t.mode_integration==='direct'&&t.statut==='traite'?'Fiche rangée par le partenaire':TRANSMISSION_STATUTS[t.statut as keyof typeof TRANSMISSION_STATUTS]}</span></div>{t.reponse && <p className="mt-2 text-sm">{t.interne_partenaire||t.mode_integration==='direct'?'Résultat':'Réponse IRVE'} : {t.reponse}</p>}<Button variant="ghost" size="sm" onClick={()=>void telecharger(t.id,'transmission')}><Download/>Télécharger l’original</Button></article>)}</div>
   <div className="space-y-3"><h3 className="font-bold">Fiches disponibles sur mes chantiers</h3>{!q.data?.fiches.length?<p className="text-sm text-muted-foreground">Aucune fiche rattachée pour le moment.</p>:q.data.fiches.map(f=><article key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4"><div className="min-w-0"><p className="break-words font-semibold">{f.nom}</p><p className="text-sm text-muted-foreground">{dossiers.find(d=>d.id===f.rendezvous_id)?.client_nom}</p></div><Button variant="outline" onClick={()=>void telecharger(f.id,'fiche')}><Download/>Télécharger</Button></article>)}</div>
  </> : q.isLoading ? <p>Chargement…</p> : <AttachementsPartenaireBoard documents={q.data?.documents??[]} busy={busy} refreshing={q.isFetching} onRefresh={()=>void q.refetch()} onCorrection={id=>void demanderCorrection(id)}/>}
 </section>;
}
