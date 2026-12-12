import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CalendarDays, ClipboardList, Download, FileText, Inbox, ReceiptText } from 'lucide-react';
import { Button } from './ui/button';
import { listeTransmissionsEquipe, lienTransmissionEquipe, traiterTransmissionEquipe } from '@/lib/transmissions-partenaires.functions';
import { TRANSMISSION_STATUTS, libelleNature } from '@/lib/transmissions-partenaires';

const CASES = [
  { cle: 'planning', titre: 'Plannings', aide: 'Lus à l’arrivée : les rendez-vous sont créés dans le Planning.', icone: CalendarDays, classe: 'border-sky-500/50 text-sky-600 dark:text-sky-300' },
  { cle: 'fiche', titre: 'Fiches techniques', aide: 'Rangées sur le chantier concerné.', icone: ClipboardList, classe: 'border-violet-500/50 text-violet-600 dark:text-violet-300' },
  { cle: 'commande', titre: 'Bons de commande', aide: 'À rapprocher du chantier et de sa facture dans « Bons de commande ».', icone: ReceiptText, classe: 'border-amber-500/50 text-amber-600 dark:text-amber-300' },
] as const;
type Case = (typeof CASES)[number]['cle'];

/** Boîte de réception unique : tout ce qu'un partenaire dépose pour l'entreprise, rangé par nature. */
export function TransmissionsPartenairesEquipe() {
  const lire = useServerFn(listeTransmissionsEquipe), lien = useServerFn(lienTransmissionEquipe), traiter = useServerFn(traiterTransmissionEquipe), qc = useQueryClient();
  const q = useQuery({ queryKey: ['transmissions-partenaires-equipe'], queryFn: () => lire() });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const [ouverte, setOuverte] = useState<Case>('planning');
  const [traites, setTraites] = useState(false);

  async function marquer(id: string, statut: 'traite' | 'refuse') {
    const reponse = window.prompt(statut === 'traite' ? 'Précisez ce qui a été fait (ex. commande rapprochée, planning intégré). Cette action ne modifie aucun rendez-vous ni aucune facture.' : 'Indiquez la correction demandée au partenaire.');
    if (!reponse) return;
    setBusy(true); setError('');
    try { await traiter({ data: { id, statut, reponse } }); await qc.invalidateQueries({ queryKey: ['transmissions-partenaires-equipe'] }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Traitement impossible.'); }
    finally { setBusy(false); }
  }

  const tous = q.data ?? [];
  const aTraiter = (c: Case) => tous.filter((t) => t.nature === c && t.statut === 'en_attente').length;
  const liste = tous.filter((t) => t.nature === ouverte && (traites ? t.statut !== 'en_attente' : t.statut === 'en_attente'));
  const nbTraites = tous.filter((t) => t.nature === ouverte && t.statut !== 'en_attente').length;

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold"><Inbox className="size-5 text-primary" />Reçus des partenaires</h2>
        <p className="mt-1 text-sm text-muted-foreground">Tout ce qu’un partenaire dépose pour vous arrive ici, rangé en trois cases. Le chiffre indique ce qui reste à traiter.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-3" role="tablist" aria-label="Nature des documents reçus">
        {CASES.map((c) => (
          <button key={c.cle} type="button" role="tab" aria-selected={ouverte === c.cle} onClick={() => { setOuverte(c.cle); setTraites(false); }}
            className={`rounded-xl border-2 p-3 text-left transition ${ouverte === c.cle ? `${c.classe} bg-background` : 'border-border text-foreground'}`}>
            <span className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 font-semibold"><c.icone className="size-4 shrink-0" />{c.titre}</span>
              <span className="text-2xl font-bold tabular-nums">{aTraiter(c.cle)}</span>
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">{c.aide}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={traites ? 'outline' : 'default'} onClick={() => setTraites(false)}>À traiter ({aTraiter(ouverte)})</Button>
        <Button size="sm" variant={traites ? 'default' : 'outline'} onClick={() => setTraites(true)}>Déjà traités ({nbTraites})</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {q.error && <p role="alert" className="text-sm text-destructive">{q.error.message}</p>}
      {q.isLoading ? <p className="text-sm">Chargement…</p> : !liste.length ? (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">{traites ? 'Aucun document traité dans cette case.' : 'Rien à traiter dans cette case.'}</p>
      ) : liste.map((t) => (
        <article key={t.id} className="space-y-2 rounded-xl border border-border p-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <div className="min-w-0">
              <p className="break-words font-semibold">{t.partenaires?.nom} — {t.nom}</p>
              <p className="text-xs text-muted-foreground">{libelleNature(t.nature)} · {t.rendezvous?.client_nom ?? 'Plusieurs chantiers'} · reçu le {new Date(t.created_at).toLocaleDateString('fr-FR')}</p>
            </div>
            <span className="text-sm text-primary">{t.statut === 'en_attente' ? 'À traiter' : TRANSMISSION_STATUTS[t.statut as keyof typeof TRANSMISSION_STATUTS]}</span>
          </div>
          {t.commentaire && <p className="whitespace-pre-wrap text-sm">{t.commentaire}</p>}
          {t.reponse && <p className="text-sm text-muted-foreground">Réponse : {t.reponse}</p>}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" asChild><Link to="/documents-recus/$id" params={{ id: t.id }}><FileText />Lire le document</Link></Button>
            <Button variant="outline" size="sm" onClick={() => void lien({ data: { id: t.id } }).then((url) => window.location.assign(url)).catch((e) => setError(e instanceof Error ? e.message : 'Téléchargement impossible.'))}><Download />Télécharger l’original</Button>
            {t.statut === 'en_attente' && <>
              {t.nature === 'commande'
                ? <Button variant="outline" size="sm" asChild><Link to="/attachements/commandes">Ouvrir Bons de commande</Link></Button>
                : <Button variant="outline" size="sm" asChild><Link to="/planning">Ouvrir le Planning</Link></Button>}
              <Button size="sm" disabled={busy} onClick={() => void marquer(t.id, 'traite')}>Marquer comme traité</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void marquer(t.id, 'refuse')}>Demander une correction</Button>
            </>}
          </div>
        </article>
      ))}
    </section>
  );
}
