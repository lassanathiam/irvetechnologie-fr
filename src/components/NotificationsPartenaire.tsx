import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, ArrowRight } from 'lucide-react';
import { notificationsPartenaire, lireNotificationPartenaire } from '@/lib/partenaires.functions';
import { Button } from './ui/button';

export function NotificationsPartenaire({ token, session, ouvert }: { token: string; session: string; ouvert: boolean }) {
  const lire = useServerFn(notificationsPartenaire);
  const marquer = useServerFn(lireNotificationPartenaire);
  const qc = useQueryClient();
  const cle = ['notifications-partenaire', token, session];
  const q = useQuery({ queryKey: cle, queryFn: () => lire({ data: { token, session } }), refetchInterval: 30_000, refetchOnWindowFocus: true });
  const lu = useMutation({ mutationFn: (id: string) => marquer({ data: { token, session, id } }), onSuccess: () => qc.invalidateQueries({ queryKey: cle }) });
  const nonLues = q.data?.filter(n => !n.lu_at).length ?? 0;
  if (!ouvert) return nonLues > 0 ? <Link to="/partenaire/$token" params={{ token }} search={{ rubrique: 'notifications' }} className="flex min-h-12 items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm font-semibold"><Bell className="size-4 shrink-0" />{nonLues} nouvelle{nonLues > 1 ? 's' : ''} notification{nonLues > 1 ? 's' : ''}<ArrowRight className="ml-auto size-4" /></Link> : null;
  return <section className="space-y-4" aria-label="Notifications partenaires">
    <div><h1 className="text-2xl font-bold">Notifications <span className="text-primary">({nonLues} non lues)</span></h1><p className="mt-2 text-sm text-muted-foreground">Affectations, avancement, problèmes et documents disponibles. Les nouvelles alertes sont aussi envoyées au contact du partenaire par email.</p></div>
    {q.isPending && <p role="status">Chargement des alertes…</p>}
    {q.error && <div role="alert">Les alertes ne sont pas disponibles.<Button variant="outline" onClick={() => void q.refetch()}>Réessayer</Button></div>}
    {lu.error && <p role="alert" className="text-destructive">La lecture n’a pas été enregistrée. Réessayez.</p>}
    {q.data?.length === 0 && <p className="rounded-xl border border-border bg-card p-5 text-muted-foreground">Aucune notification pour le moment. Les prochains changements apparaîtront ici.</p>}
    <ul className="space-y-3">{q.data?.map(n => <li key={n.id} className={`rounded-xl border bg-card p-4 ${n.lu_at ? 'border-border' : 'border-primary/50'}`}>
      <p className="font-semibold">{!n.lu_at && <span className="mr-2 text-primary">●</span>}{n.titre}</p>
      <p className="mt-1 break-words text-sm">{n.message}</p>
      <p className="mt-2 text-xs text-muted-foreground">{new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }).format(new Date(n.created_at))}</p>
      <div className="mt-3 flex flex-wrap gap-2"><Link to="/partenaire/$token" params={{ token }} search={{ rubrique: n.rubrique, ...(n.rendezvous_id ? { dossier: n.rendezvous_id } : {}) }} onClick={() => { if (!n.lu_at) lu.mutate(n.id); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary">Consulter le dossier<ArrowRight className="size-4" /></Link>{!n.lu_at && <Button variant="ghost" disabled={lu.isPending} onClick={() => lu.mutate(n.id)}><Check />Marquer comme lue</Button>}</div>
    </li>)}</ul>
  </section>;
}