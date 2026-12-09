import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from './ui/button';
import { transmettreDocumentPartenaire } from '@/lib/partenaires.functions';
import { classerChantiers, chantierFicheAutomatique, chantiersAFicher, type ChantierCandidat } from '@/lib/fiche-match';
import { lireFicheSansIA } from '@/lib/import-chantier-local';
import { allegerPhoto, texteFichierSansIA } from '@/lib/fichier-chantier-local';
import { transmissionRecevable } from '@/lib/transmissions-partenaires';

type Candidat = ChantierCandidat & { statut?: string | null };
type Ligne = { id: string; fichier: File; client: string; resume: string; fiche: ReturnType<typeof lireFicheSansIA>; rdv: string | null; fait: boolean; erreur: string; lecture: boolean };
const dataUrl = (f: File) => new Promise<string>((resolve, reject) => {
 const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error('Lecture du fichier impossible.')); r.readAsDataURL(f);
});

export function FichesPartenaire({token,session,candidats,avecFiche}:{token:string;session:string;candidats:Candidat[];avecFiche:Set<string>}) {
 const envoyer = useServerFn(transmettreDocumentPartenaire), qc = useQueryClient();
 const mutation = useMutation({ mutationFn: envoyer });
 const [lignes,setLignes] = useState<Ligne[]>([]), [busy,setBusy] = useState(''), [erreur,setErreur] = useState('');
 const { ouverts } = chantiersAFicher(candidats,avecFiche);
 const cible = (l: Ligne) => l.rdv ?? chantierFicheAutomatique(classerChantiers(l.fiche,ouverts));
 async function lire(files:File[]) {
  setErreur('');
  for (const f of files) {
   setBusy(`Lecture de ${f.name}…`);
   try {
    const fichier = await allegerPhoto(f);
    if (!transmissionRecevable('fiche',fichier.name,fichier.size,'a-rapprocher')) throw new Error('Format non accepté ou fichier de plus de 8 Mo.');
    let texte = '', lecture = true;
    try { texte = await texteFichierSansIA(fichier); } catch { lecture = false; }
    const fiche = lireFicheSansIA(texte);
    setLignes(ls => [...ls,{id:crypto.randomUUID(),fichier,client:fiche.client_nom??'Non reconnu',resume:fiche.resume??'',fiche,rdv:null,fait:false,erreur:'',lecture}]);
   } catch(e) { setErreur(`${f.name} : ${e instanceof Error?e.message:'Lecture impossible.'}`); }
  }
  setBusy('');
 }
 async function ranger() {
  for(const l of lignes) {
   const rdv = cible(l);
   if(l.fait || !rdv) continue;
   setBusy(`Rangement de ${l.fichier.name}…`);
   try {
    await mutation.mutateAsync({data:{token,session,id:l.id,nature:'fiche',nom:l.fichier.name,data_url:await dataUrl(l.fichier),commentaire:l.resume,rendezvous_id:rdv,mode_integration:'direct',interne:false}});
    setLignes(ls=>ls.map(x=>x.id===l.id?{...x,fait:true,erreur:''}:x));
   } catch(e) {setLignes(ls=>ls.map(x=>x.id===l.id?{...x,erreur:e instanceof Error?e.message:'Rangement impossible.'}:x));}
  }
  await Promise.all([qc.invalidateQueries({queryKey:['documents-partenaire',token]}),qc.invalidateQueries({queryKey:['espace-partenaire',token]})]);
  setBusy('');
 }
 const nombre=lignes.filter(l=>cible(l)&&!l.fait).length;
 return <section className="space-y-3 rounded-2xl border border-primary/30 bg-card p-5">
  <h3 className="font-bold">Importer mes fiches techniques</h3>
  <p className="text-sm text-muted-foreground">Choisissez une ou plusieurs fiches. Lecture gratuite et rapprochement par client, adresse et ville sur vos chantiers uniquement. Relisez puis rangez tout en une fois ; seuls les cas incertains restent à choisir. Les informations déjà saisies ne sont pas écrasées.</p>
  <label className="block text-sm font-semibold">Fiches techniques (une ou plusieurs)<input aria-label="Fiches techniques (une ou plusieurs)" type="file" multiple disabled={!!busy} accept=".pdf,.xlsx,.xls,.ods,.csv,.txt,.png,.jpg,.jpeg,.webp,image/*" className="mt-2 block w-full min-w-0 rounded-lg border border-dashed border-primary/40 p-3" onChange={e=>{const fs=Array.from(e.target.files??[]);e.target.value='';void lire(fs);}}/></label>
  {busy && <p role="status" className="text-sm text-primary">{busy}</p>}
  {erreur && <p role="alert" className="text-sm text-destructive">{erreur}</p>}
  {lignes.map(l=><article key={l.id} className="space-y-2 rounded-xl border border-border p-3">
   <p className="break-words font-semibold">{l.fichier.name}</p><p className="text-sm text-muted-foreground">Client lu : {l.client}</p>
   {l.fait?<p className="text-sm text-primary">Fiche rangée sur le chantier</p>:<><label className="block text-sm">Chantier de {l.fichier.name}<select aria-label={`Chantier de ${l.fichier.name}`} value={cible(l)} disabled={!!busy} onChange={e=>setLignes(ls=>ls.map(x=>x.id===l.id?{...x,rdv:e.target.value}:x))} className="mt-1 w-full rounded-lg border border-border bg-background p-2"><option value="">À rapprocher manuellement</option>{ouverts.map(c=><option key={c.id} value={c.id}>{c.client_nom} · {c.adresse} · {c.cp_ville} · {new Date(c.date_debut).toLocaleDateString('fr-FR')}{avecFiche.has(c.id)?' · fiche déjà présente':''}</option>)}</select></label><p className="text-xs text-muted-foreground">{cible(l)?'Rapprochement prêt : vérifiez le chantier avant de ranger.':l.lecture?'Aucun rapprochement certain : choisissez le chantier.':'Lecture indisponible : l’original peut être rangé en choisissant le chantier.'}</p><Button variant="ghost" disabled={!!busy} onClick={()=>setLignes(ls=>ls.filter(x=>x.id!==l.id))}>Retirer la fiche</Button></>}
   {l.erreur&&<p role="alert" className="text-sm text-destructive">{l.erreur}</p>}
  </article>)}
  {lignes.length>0&&<Button disabled={!!busy||!nombre} onClick={()=>void ranger()}>Ranger {nombre} fiche(s)</Button>}
 </section>;
}
