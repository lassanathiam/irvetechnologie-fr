import { Link } from '@tanstack/react-router';
import { ArrowUpRight, CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import type { documentsPartenaire } from '@/lib/partenaires.functions';
import { titreAttachement } from '@/lib/attachement-titre';
import { COLONNES_ATTACHEMENTS_PARTENAIRE, colonneAttachementPartenaire } from '@/lib/attachements-partenaire-suivi';

type Document = Awaited<ReturnType<typeof documentsPartenaire>>['documents'][number];
const euros = (v: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v);
const date = (v: string) => new Date(v.length === 10 ? `${v}T12:00:00` : v).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
const TONS = {
  validation: 'border-mission-date text-mission-date dark:text-mission-date-label',
  facturation: 'border-primary text-primary',
  depot: 'border-mission-department text-foreground',
  paiement: 'border-mission-date text-foreground',
  cloture: 'border-operational text-operational',
  correction: 'border-destructive text-destructive',
};

export function AttachementsPartenaireBoard({ documents, busy, refreshing, onRefresh, onCorrection }: {
  documents: Document[];
  busy: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onCorrection: (id: string) => void;
}) {
  const colonnes = COLONNES_ATTACHEMENTS_PARTENAIRE.map(c => ({ ...c, documents: documents.filter(a => colonneAttachementPartenaire(a) === c.cle) }));
  function carte(a: Document) {
    const colonne = colonneAttachementPartenaire(a);
    const aValider = a.validation_requise && (colonne === 'validation' || colonne === 'correction') && a.statut !== 'refuse';
    return <article key={a.id} className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 shadow-sm">
      <p className="break-words text-sm font-bold"><FileText className="mr-1.5 inline size-4 text-primary" />{titreAttachement(a)}</p>
      <p className="text-xs text-muted-foreground">{date(a.date_emission)} · {euros(Number(a.total_ht))} HT</p>
      {a.accepted_at && <p className="break-words text-xs text-muted-foreground"><CheckCircle2 className="mr-1 inline size-3.5" />Validé par {a.signataire_nom || 'le partenaire'} le {date(a.accepted_at)}</p>}
      <p className="break-words text-xs">{a.bon_commande ? `Commande : ${a.bon_commande}` : 'Commande non renseignée'}</p>
      {a.facture && <div className="space-y-1 rounded-lg bg-muted/40 p-2 text-xs">
        <p className="break-words font-semibold">Facture {a.facture.numero}{a.facture.statut === 'annulee' ? ' · Annulée' : a.facture.statut === 'brouillon' ? ' · Brouillon' : ''}</p>
        {a.facture.depose_at && <p>Déposée le {date(a.facture.depose_at)}</p>}
        {a.facture.paid_at ? <p className="font-semibold text-operational">Payée le {date(a.facture.paid_at)}</p> : a.facture.statut === 'payee' ? <p className="font-semibold text-operational">Paiement enregistré</p> : a.facture.date_echeance ? <p>Échéance : {date(a.facture.date_echeance)}</p> : null}
      </div>}
      <Button variant="outline" asChild className="h-auto min-h-10 w-full whitespace-normal px-2 py-2 text-xs"><Link to="/attachement/$token" params={{ token: a.public_token }}><ArrowUpRight className="shrink-0" />{aValider ? 'Consulter et valider' : 'Consulter et télécharger'}</Link></Button>
      {(colonne === 'validation' || colonne === 'correction') && <Button variant="ghost" className="h-auto min-h-9 w-full whitespace-normal px-2 text-xs" disabled={busy} onClick={() => onCorrection(a.id)}>Demander une correction</Button>}
      {colonne === 'correction' && a.demande_correction && <p className="break-words text-xs text-destructive">Demande transmise : {a.demande_correction}</p>}
    </article>;
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-sm text-muted-foreground">Chaque attachement avance automatiquement selon la validation et le suivi réel de sa facture. Aucun dépôt ni paiement n’est déclaré automatiquement.</p><Button variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}><RefreshCw className={refreshing ? 'animate-spin' : ''} />Actualiser le suivi</Button></div>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {colonnes.filter(c => c.cle !== 'correction').map(c => <section key={c.cle} aria-label={c.titre} className={`min-w-0 rounded-2xl border border-border border-t-4 bg-muted/20 p-3 ${TONS[c.cle]}`}>
        <div className="flex items-start justify-between gap-2"><h3 className="text-sm font-bold">{c.titre}</h3><span className="shrink-0 rounded-full bg-card px-2 py-0.5 text-xs font-bold" aria-label={`${c.documents.length} attachement(s)`}>{c.documents.length}</span></div>
        <p className="mb-4 mt-2 text-xs text-muted-foreground">{c.detail}</p>
        <div className="space-y-3 text-foreground">{c.documents.length ? c.documents.map(carte) : <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">Aucun attachement à cette étape.</p>}</div>
      </section>)}
    </div>
    {colonnes.filter(c => c.cle === 'correction' && c.documents.length > 0).map(c => <section key={c.cle} aria-label={c.titre} className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4"><h3 className="font-bold text-destructive">{c.titre} ({c.documents.length})</h3><p className="mb-3 mt-1 text-xs text-muted-foreground">{c.detail}</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{c.documents.map(carte)}</div></section>)}
  </div>;
}