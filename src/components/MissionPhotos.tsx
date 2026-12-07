import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Images, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { photosMission, ajouterPhotoMission, retirerPhotoMission } from '@/lib/mission-terrain.functions';
import { categoriesRetourObligatoires, categoriesRetourOptionnelles, RETOUR_CATEGORIES_LABELS } from '@/lib/planning.functions';
import { photosParEtape } from '@/lib/photos-etapes';
import { compressImage } from '@/lib/image-compress';
import { Button } from '@/components/ui/button';
export function MissionPhotos({token,session,rdv,onClose}:{token:string;session:string;rdv:{id:string;client_nom:string;type:string;partenaire:string|null;reseau_client:string|null;termine_at:string|null};onClose:()=>void}){
 const lire=useServerFn(photosMission),ajouter=useServerFn(ajouterPhotoMission),retirer=useServerFn(retirerPhotoMission),qc=useQueryClient();
 const q=useQuery({queryKey:['mission-photos',token,rdv.id],queryFn:()=>lire({data:{token,session,id:rdv.id}}),refetchInterval:90_000});
 const [busy,setBusy]=useState(false),[legende,setLegende]=useState('');
 const cats=[...categoriesRetourObligatoires(rdv.type,rdv.partenaire,rdv.reseau_client),...categoriesRetourOptionnelles(rdv.type,rdv.partenaire,rdv.reseau_client)];
 async function upload(files:File[],categorie:string){setBusy(true);try{for(const file of files){const data_url=await compressImage(file,1600,0.75);await ajouter({data:{token,session,id:rdv.id,categorie,legende,data_url}});}setLegende('');await qc.invalidateQueries({queryKey:['mission-photos',token,rdv.id]});toast.success('Photos enregistrées.');}catch(e){toast.error(e instanceof Error?e.message:'Envoi impossible.');}finally{setBusy(false);}}
 return <div role="dialog" aria-modal="true" aria-label="Photos de la mission" className="fixed inset-0 z-[2000] bg-background/95 overflow-y-auto p-3"><div className="max-w-3xl mx-auto py-3 space-y-4">
 <header className="flex justify-between gap-2"><h2 className="text-xl font-bold">Photos · {rdv.client_nom}</h2><Button size="icon" variant="ghost" aria-label="Fermer les photos" onClick={onClose}><X/></Button></header>
 {q.error&&<p role="alert" className="text-destructive">{q.error.message}</p>}{busy&&<p className="text-primary">Enregistrement en cours…</p>}
 {!rdv.termine_at&&<label className="block text-sm">Commentaire pour les prochaines photos<input maxLength={160} value={legende} onChange={e=>setLegende(e.target.value)} className="w-full border border-border rounded-md bg-background p-2 mt-1"/></label>}
 {photosParEtape([...new Set(cats)]).map(etape=><section key={etape.id} className="space-y-3 border-t border-border pt-4"><h3 className="font-bold text-primary">{etape.numero} · {etape.nom}</h3>{etape.categories.map(cat=><div key={cat} className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{RETOUR_CATEGORIES_LABELS[cat]??cat}</h4></div>
 {!rdv.termine_at&&<div className="grid grid-cols-2 gap-2"><label className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary bg-primary/10 text-sm font-bold ${busy?'opacity-50':''}`}><Camera className="size-4"/>Prendre photo<input type="file" accept="image/*" capture="environment" className="hidden" disabled={busy} aria-label={`Prendre en photo ${RETOUR_CATEGORIES_LABELS[cat]??cat}`} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void upload(files,cat);}}/></label><label className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-semibold ${busy?'opacity-50':''}`}><Images className="size-4"/>Galerie<input type="file" accept="image/*" multiple className="hidden" disabled={busy} aria-label={`Choisir dans la galerie ${RETOUR_CATEGORIES_LABELS[cat]??cat}`} onChange={e=>{const files=Array.from(e.target.files??[]);e.target.value='';void upload(files,cat);}}/></label></div>}
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{q.data?.filter(p=>p.categorie===cat).map(p=><figure key={p.id} className="border border-border rounded-md overflow-hidden">{p.url&&<img src={p.url} alt={p.legende||RETOUR_CATEGORIES_LABELS[cat]} className="w-full aspect-square object-cover"/>}<figcaption className="p-2 flex items-center justify-between gap-1 text-xs"><span className="break-words">{p.legende}</span>{!rdv.termine_at&&<Button size="icon" variant="ghost" aria-label="Retirer cette photo" disabled={busy} onClick={async()=>{if(!window.confirm('Retirer cette photo ?'))return;setBusy(true);try{await retirer({data:{token,session,id:rdv.id,photo_id:p.id}});await qc.invalidateQueries({queryKey:['mission-photos',token,rdv.id]});}catch(e){toast.error(e instanceof Error?e.message:'Suppression impossible.');}finally{setBusy(false);}}}><Trash2/></Button>}</figcaption></figure>)}</div>
 </div>)}</section>)}
 </div></div>;
}
