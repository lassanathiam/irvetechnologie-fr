import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowUpRight, CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import { Button } from './ui/button';
import type { documentsPartenaire } from '@/lib/partenaires.functions';
import { titreAttachement } from '@/lib/attachement-titre';
import { colonneAttachementPartenaire, moisAttachementsPartenaire, totauxAttachementsPartenaire, type ColonneAttachementPartenaire } from '@/lib/attachements-partenaire-suivi';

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
  const [mois, setMois] = useState('');
  const [choix, setChoix] = useState<ColonneAttachementPartenaire | null>(null);
  const listeMois = moisAttachementsPartenaire(documents);
  const totaux = totauxAttachementsPartenaire(documents, mois);
  const colonnes = totaux.colonnes.filter(c => c.cle !== 'correction' || c.documents.length > 0);
  const ouverte = colonnes.find(c => c.cle === choix && c.documents.length > 0) ?? colonnes.find(c => c.documents.length > 0) ?? null;
  const nomMois = (m: string) => { const t = new Date(`${m}-15T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); };
  function carte(a: Document) {
    const colonne = colonneAttachementPartenaire(a);
    const aValider = a.validation_requise && (colonne === 'validation' || colonne === 'correction') && a.statut !== 'refuse';
    return <article key={a.id} className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-3 shadow-sm">
      <p className="break-words text-sm font-bold"><FileText className="mr-1.5 inline size-4 text-primary" />{titreAttachement(a)}</p>
      <p className="text-xs text-muted-foreground">{date(a.date_emission)} · {euros(Number(a.total_ht))} HT</p>
      {a.accepted_at && <p className="break-words text-xs text-muted-foreground"><CheckCircle2 className="mr-1 inline size-3.5" />Validé par {a.signataire_nom || 'le partenaire'} le {date(a.accepted_at)}</p>}
      {a.vente_directe
        ? <p className="break-words text-xs font-semibold text-primary">Vente directe — devis accepté{a.objet ? ` · ${a.objet}` : ''}</p>
        : <p className="break-words text-xs">{a.bon_commande ? `Commande : ${a.bon_commande}` : 'Commande non renseignée'}</p>}
      {a.facture && <div className="space-y-1 rounded-lg bg-muted/40 p-2 text-xs">
        <p className="break-words font-semibold">Facture {a.facture.numero}{a.facture.statut === 'annulee' ? ' · Annulée' : a.facture.statut === 'brouillon' ? ' · Brouillon' : ''}</p>
        {a.facture.depose_at && <p>Déposée le {date(a.facture.depose_at)}</p>}
        {a.facture.paid_at ? <p className="font-semibold text-operational">Payée le {date(a.facture.paid_at)}</p> : a.facture.statut === 'payee' ? <p className="font-semibold text-operational">Paiement enregistré</p> : a.facture.date_echeance ? <p>Échéance : {date(a.facture.date_echeance)}</p> : null}
      </div>}
      <Button variant="outline" asChild className="h-auto min-h-10 w-full whitespace-normal px-2 py-2 text-xs">{a.vente_directe
        ? <Link to="/facture-client/$token" params={{ token: a.public_token }}><ArrowUpRight className="shrink-0" />Consulter la facture</Link>
        : <Link to="/attachement/$token" params={{ token: a.public_token }}><ArrowUpRight className="shrink-0" />{aValider ? 'Consulter et valider' : 'Consulter et télécharger'}</Link>}</Button>
      {(colonne === 'validation' || colonne === 'correction') && <Button variant="ghost" className="h-auto min-h-9 w-full whitespace-normal px-2 text-xs" disabled={busy} onClick={() => onCorrection(a.id)}>Demander une correction</Button>}
      {colonne === 'correction' && a.demande_correction && <p className="break-words text-xs text-destructive">Demande transmise : {a.demande_correction}</p>}
    </article>;
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <label className="block min-w-0 text-sm font-semibold">Période
        <select value={mois} onChange={e => setMois(e.target.value)} className="mt-1 block h-11 w-full min-w-48 rounded-lg border border-border bg-card px-3 text-sm font-medium">
          <option value="">Toute la période</option>
          {listeMois.map(m => <option key={m} value={m}>{nomMois(m)}</option>)}
        </select>
      </label>
      <Button variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}><RefreshCw className={refreshing ? 'animate-spin' : ''} />Actualiser le suivi</Button>
    </div>
    <div className="min-w-0 rounded-2xl border border-primary/30 bg-card p-4 shadow-xs">
      <p className="text-xs font-semibold text-muted-foreground">Reste à régler · {mois ? nomMois(mois) : 'toute la période'}</p>
      <p className="mt-1 break-words text-3xl font-extrabold">{euros(totaux.reste_ht)} <span className="text-sm font-semibold">HT</span></p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Part déjà payée"><div className="h-full rounded-full bg-operational" style={{ width: `${totaux.total_ht > 0 ? Math.min(100, Math.round((totaux.paye_ht / totaux.total_ht) * 100)) : 0}%` }} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <p className="min-w-0"><span className="block text-xs text-muted-foreground">Total attaché · {totaux.nombre} doc.</span><span className="break-words font-bold text-primary">{euros(totaux.total_ht)} HT</span></p>
        <p className="min-w-0"><span className="block text-xs text-muted-foreground">Déjà payé</span><span className="break-words font-bold text-operational">{euros(totaux.paye_ht)} HT</span></p>
      </div>
    </div>
    <div role="tablist" aria-label="Étapes des attachements" className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
      {colonnes.map(c => {
        const actif = ouverte?.cle === c.cle;
        return <button key={c.cle} type="button" role="tab" aria-selected={actif} disabled={c.documents.length === 0} onClick={() => setChoix(c.cle)} className={`min-w-0 rounded-xl border border-t-4 p-3 text-left transition disabled:opacity-50 ${TONS[c.cle]} ${actif ? 'bg-card shadow-md ring-2 ring-primary/40' : 'bg-muted/20 hover:bg-card'}`}>
          <span className="flex items-start justify-between gap-2"><span className="min-w-0 break-words text-xs font-bold leading-tight">{c.titre}</span><span className="shrink-0 text-2xl font-extrabold leading-none">{c.documents.length}</span></span>
          {c.documents.length > 0 && <span className="mt-2 block break-words text-sm font-bold text-foreground">{euros(c.total_ht)} HT</span>}
        </button>;
      })}
    </div>
    {ouverte ? <section role="tabpanel" aria-label={ouverte.titre} className={`min-w-0 rounded-2xl border border-t-4 bg-muted/20 p-3 sm:p-4 ${TONS[ouverte.cle]}`}>
      <h3 className="text-sm font-bold">{ouverte.titre} · {euros(ouverte.total_ht)} HT</h3>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">{ouverte.detail}</p>
      <div className="grid gap-3 text-foreground sm:grid-cols-2 lg:grid-cols-3">{ouverte.documents.map(carte)}</div>
    </section> : <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Aucun attachement sur cette période.</p>}
    <p className="text-xs text-muted-foreground">Chaque attachement avance automatiquement selon la validation et le suivi réel de sa facture. Aucun dépôt ni paiement n’est déclaré automatiquement.</p>
  </div>;
}
