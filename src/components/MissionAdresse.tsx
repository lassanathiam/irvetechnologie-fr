import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQueryClient } from '@tanstack/react-query';
import { Home, Pencil, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { enregistrerAdresseMission } from '@/lib/mission-terrain.functions';

export function MissionAdresse({token,session,adresse,onSaved}:{token:string;session:string;adresse:string|null;onSaved?:()=>void}) {
  const enregistrer=useServerFn(enregistrerAdresseMission),qc=useQueryClient();
  const [edit,setEdit]=useState(false),[saisie,setSaisie]=useState(adresse??''),[busy,setBusy]=useState(false),[erreur,setErreur]=useState('');
  if(adresse&&!edit)return <section className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"><div className="min-w-0"><h2 className="flex items-center gap-2 font-semibold"><Home className="size-4"/>Mon point de départ</h2><p className="mt-1 break-words text-sm text-muted-foreground">{adresse}</p></div><Button variant="outline" size="sm" onClick={()=>{setSaisie(adresse);setEdit(true);}}><Pencil/>Modifier mon adresse</Button></section>;
  return <form className="mx-auto w-full max-w-lg space-y-4 py-5" onSubmit={e=>{e.preventDefault();setBusy(true);setErreur('');void enregistrer({data:{token,session,adresse:saisie}}).then(async()=>{await qc.invalidateQueries({queryKey:['mission-terrain',token]});setEdit(false);onSaved?.();}).catch(e=>setErreur(e instanceof Error?e.message:'Enregistrement impossible.')).finally(()=>setBusy(false));}}>
    <h2 className="flex items-center gap-2 text-xl font-bold"><Home/>Mon adresse de départ</h2>
    <label className="block text-sm font-semibold">Numéro et rue, code postal et ville<input aria-label="Mon adresse de départ" autoComplete="street-address" required minLength={10} maxLength={300} value={saisie} onChange={e=>setSaisie(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-background p-3"/></label>
    {erreur&&<p role="alert" className="text-sm text-destructive">{erreur}</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={busy}><Save/>{busy?'Enregistrement…':'Enregistrer mon adresse'}</Button>{adresse&&<Button type="button" variant="outline" disabled={busy} onClick={()=>setEdit(false)}>Annuler</Button>}</div>
  </form>;
}