import { statutAffiche } from '@/lib/echec-chantier';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Copy, Link2, MapPin, Maximize2, RotateCcw, Search, ShieldOff, Trash2, UserPlus, Users, X } from 'lucide-react';
import { toast } from 'sonner';
import { ProShell } from '@/components/ProShell';
import { Button } from '@/components/ui/button';
import { InterventionsMap, type MapMarker } from '@/components/InterventionsMap';
import { TelechargerDossierRetour } from '@/components/TelechargerDossierRetour';
import { gestionTechniciens, inviterTechnicien, affecterMission, revoquerTechnicien, supprimerTechnicien } from '@/lib/mission-terrain.functions';
import { lienInvitationMission, villeChantier, zoneChantier } from '@/lib/affectation-zones';
import { lundiMissionTerrain, compterOngletsMission, ongletMission, missionModifiable, ONGLETS_MISSION, type OngletMission } from '@/lib/mission-terrain';
import { couleurTechnicien } from '@/lib/couleurs-techniciens';
import { compteursTechniciens, libelleTypeChantier, styleStatut } from '@/lib/planning-styles';

export const Route = createFileRoute('/_authenticated/techniciens')({
  validateSearch: (search: Record<string, unknown>): { avancement?: string } => ({ ...(typeof search['avancement'] === 'string' ? { avancement: search['avancement'] } : {}) }),
  head: () => ({ meta: [
    { title: 'Affectation par zone — Borne de l’Ouest' },
    { name: 'description', content: 'Affectez les chantiers par zone et par date, et invitez vos techniciens dans leur espace terrain privé.' },
    { property: 'og:title', content: 'Affectation par zone — Borne de l’Ouest' },
    { property: 'og:description', content: 'Carte des chantiers et affectation des tournées aux techniciens.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' },
  ] }), component: TechniciensPage,
});

const dateJour = (date: string) => new Date(date).toLocaleDateString('fr-CA', { timeZone: 'Europe/Paris' });
const dateLisible = (date: string) => {
  const d = new Date(date);
  return `${d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '-')} ${d.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })}`;
};

/** Clé « AAAA-MM-JJ » décalée de `decalage` jours, dans le même fuseau que `dateJour`. */
function jourSuivant(cle: string, decalage: number) {
  const [a, m, j] = cle.split('-').map(Number);
  const d = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1, (j ?? 1) + decalage, 12));
  return dateJour(d.toISOString());
}

/** Clé du lundi de la semaine contenant cette date. */
function lundiDe(d: Date) {
  const cle = dateJour(d.toISOString());
  const decalage = (new Date(`${cle}T12:00:00Z`).getUTCDay() + 6) % 7;
  return jourSuivant(cle, -decalage);
}

/** Semaine de travail par défaut : le dimanche, on montre la semaine qui arrive. */
function semaineParDefaut() { return lundiMissionTerrain(); }

/** « lundi 7 décembre » — nom du jour et numéro calculés sur la même date. */
function libelleJour(cle: string) {
  return new Date(`${cle}T12:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'long' });
}

function libelleCourt(cle: string) {
  return new Date(`${cle}T12:00:00Z`).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: 'numeric', month: 'short' });
}

function TechniciensPage() {
  const rechercheRoute = Route.useSearch(), navigate = Route.useNavigate();
  const avancement = ONGLETS_MISSION.find(o => o === rechercheRoute.avancement);
  const isMobile = useIsMobile();
  const lire = useServerFn(gestionTechniciens), inviter = useServerFn(inviterTechnicien), affecter = useServerFn(affecterMission), revoquer = useServerFn(revoquerTechnicien), supprimer = useServerFn(supprimerTechnicien), qc = useQueryClient();
  const q = useQuery({ queryKey: ['gestion-techniciens'], queryFn: () => lire(), refetchInterval: 30_000 });
  const [nom, setNom] = useState(''), [tel, setTel] = useState(''), [busy, setBusy] = useState(false);
  const [recherche, setRecherche] = useState(''), [techFiltre, setTechFiltre] = useState(''), [zone, setZone] = useState('');
  const [mode, setMode] = useState<'semaine' | 'tous'>('semaine'), [semaine, setSemaine] = useState(() => semaineParDefaut());
  const [selected, setSelected] = useState<string[]>([]), [affectation, setAffectation] = useState(''), [tour, setTour] = useState('nouvelle'), [carteGrande, setCarteGrande] = useState(false);
  const techniciens = q.data?.techniciens ?? [], tous = q.data?.rdvs ?? [];
  const actifs = techniciens.filter(t => t.actif);
  const compteurs = compteursTechniciens(tous.filter(r => missionModifiable(r.statut, r.termine_at)), actifs);
  const tours = [...new Set(tous.map(r => r.tournee_id).filter((t): t is string => Boolean(t)))];
  const normaliser = (texte: string) => texte.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr');
  const joursSemaine = Array.from({ length: 7 }, (_, i) => jourSuivant(semaine, i));
  const clesSemaine = new Set(joursSemaine);
  const horsDate = tous.filter(r => (!techFiltre || (techFiltre === 'non-affectes' ? !r.mission_technicien_id : r.mission_technicien_id === techFiltre)) && normaliser(`${r.client_nom} ${r.adresse} ${r.cp_ville ?? ''} ${r.partenaire ?? ''} ${r.reseau_client ?? ''}`).includes(normaliser(recherche)));
  const compteJour = new Map<string, number>();
  horsDate.forEach(r => { const cle = dateJour(r.date_debut); compteJour.set(cle, (compteJour.get(cle) ?? 0) + 1); });
  // Lundi → vendredi toujours affichés ; samedi et dimanche seulement s'ils contiennent des chantiers.
  const joursAffiches = [...joursSemaine.slice(0, 5), ...joursSemaine.slice(5).filter(cle => (compteJour.get(cle) ?? 0) > 0)];
  // Une étape choisie se lit toutes dates confondues, comme sur le téléphone du technicien.
  const toutesDates = mode === 'tous' || Boolean(avancement);
  const base = horsDate.filter(r => toutesDates || clesSemaine.has(dateJour(r.date_debut)));
  const zones = [...new Set(base.map(r => zoneChantier(r.cp_ville)))].sort();
  const perimetre = base.filter(r => !zone || zoneChantier(r.cp_ville) === zone);
  const perimetrePortail = horsDate.filter(r => !zone || zoneChantier(r.cp_ville) === zone);
  const etapes = compterOngletsMission(perimetrePortail);
  const rdvs = perimetre.filter(r => !avancement || ongletMission(r) === avancement);
  const affectables = rdvs.filter(r => missionModifiable(r.statut, r.termine_at));
  const villes = [...new Set(rdvs.map(r => villeChantier(r.cp_ville)))].sort((a, b) => a.localeCompare(b, 'fr'));
  const markers: MapMarker[] = rdvs.flatMap(r => r.lat != null && r.lng != null ? [{ id: r.id, lat: Number(r.lat), lng: Number(r.lng), label: r.client_nom, sub: `${r.adresse} · ${r.cp_ville ?? ''}`, statut: r.statut, probleme: r.probleme, date: dateLisible(r.date_debut), technicien: r.mission_technicien_id ? (techniciens.find(t => t.id === r.mission_technicien_id)?.nom ?? 'Technicien affecté') : null }] : []);
  function toggle(id: string) { const r = tous.find(r => r.id === id); if (!r || !missionModifiable(r.statut, r.termine_at)) return; setSelected(ids => ids.includes(id) ? ids.filter(v => v !== id) : [...ids, id]); }
  function selectionner(ids: string[]) { setSelected(avant => [...new Set([...avant, ...ids.filter(id => tous.some(r => r.id === id && missionModifiable(r.statut, r.termine_at)))])]); }
  async function run(fn: () => Promise<unknown>) { setBusy(true); try { await fn(); await qc.invalidateQueries({ queryKey: ['gestion-techniciens'] }); } catch (e) { toast.error(e instanceof Error ? e.message : 'Action impossible.'); } finally { setBusy(false); } }
  async function enregistrer() {
    if (!selected.length) return;
    if (!affectation && !window.confirm(`Retirer l’affectation de ${selected.length} chantier(s) ?`)) return;
    await run(async () => {
      const tourId = tour === 'nouvelle' ? crypto.randomUUID() : tour === 'conserver' ? null : tour;
      for (const [i, id] of selected.entries()) {
        const r = tous.find(r => r.id === id);
        await affecter({ data: { id, technicien_id: affectation || null, tournee_id: tourId, ordre: tour === 'conserver' ? (r?.tournee_ordre ?? i + 1) : i + 1 } });
        setSelected(ids => ids.filter(v => v !== id));
      }
      toast.success('Affectations enregistrées.');
    });
  }
  const carte = <InterventionsMap markers={markers} height={carteGrande ? (isMobile ? 520 : 760) : (isMobile ? 420 : 620)} couleursTechniciens affectationsVisibles selectionMode selectedIds={selected} onToggleSelect={id => { if (!busy) toggle(id); }} bases={[]} techniciens={actifs} scrollWheelZoom={carteGrande} />;

  return <ProShell><main className="mx-auto max-w-7xl min-w-0 space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Techniciens et missions</h1><p className="mt-1 text-sm text-muted-foreground">{tous.length} chantiers suivis · {actifs.length} techniciens actifs</p></div><Button variant="outline" asChild><a href="#acces-terrain"><UserPlus />Inviter un technicien</a></Button></header>
    {q.error && <p role="alert" className="text-destructive">{q.error.message}</p>}
    <section aria-label="Charge par technicien" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <button type="button" onClick={() => setTechFiltre(techFiltre === 'non-affectes' ? '' : 'non-affectes')} className={`rounded-xl border p-3 text-left transition ${techFiltre === 'non-affectes' ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-border bg-card hover:border-primary/50'}`}>
        <span className="block text-xs font-medium text-muted-foreground">Non affectés</span>
        <strong className="mt-1 block text-2xl font-bold">{compteurs.nonAffectes}</strong>
        <span className="text-xs text-muted-foreground">chantier(s) à attribuer</span>
      </button>
      {compteurs.parTechnicien.map(c => (
        <button key={c.id} type="button" onClick={() => setTechFiltre(techFiltre === c.id ? '' : c.id)} className={`rounded-xl border p-3 text-left transition ${techFiltre === c.id ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-border bg-card hover:border-primary/50'}`}>
          <span className="block truncate text-xs font-medium text-muted-foreground"><span aria-hidden="true" style={{ color: couleurTechnicien(c.nom) }}>● </span>{c.nom}</span>
          <strong className="mt-1 block text-2xl font-bold text-primary">{c.total}</strong>
          <span className="text-xs text-muted-foreground">{c.enCours > 0 ? `${c.enCours} en cours` : 'Aucun en cours'}{c.enPause > 0 ? ` · ${c.enPause} en pause` : ''}</span>
        </button>
      ))}
    </section>
    <section aria-label="Filtres" className="grid gap-2 rounded-xl border border-border bg-card p-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <label className="relative"><Search className="absolute left-3 top-3.5 size-4 text-muted-foreground" /><input aria-label="Rechercher un rendez-vous à affecter" placeholder="Client, adresse, ville ou opérateur" value={recherche} onChange={e => setRecherche(e.target.value)} className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm font-semibold pl-9 font-normal" /></label>
      <div className="flex items-center gap-1">
        <Button size="icon" variant="ghost" aria-label="Semaine précédente" disabled={toutesDates} onClick={() => setSemaine(jourSuivant(semaine, -7))}><ChevronLeft /></Button>
        <select aria-label="Période" className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm font-semibold" value={toutesDates ? 'tous' : semaine} onChange={e => { if (e.target.value === 'tous') setMode('tous'); else { setMode('semaine'); setSemaine(e.target.value); if (avancement) void navigate({ search: prev => ({ ...prev, avancement: undefined }), replace: true }); } }}>
          {[...new Set([semaineParDefaut(), jourSuivant(semaineParDefaut(), 7), semaine])].sort().map(s => <option key={s} value={s}>{s === semaineParDefaut() ? 'Cette semaine' : s === jourSuivant(semaineParDefaut(), 7) ? 'Semaine prochaine' : `Semaine du ${libelleCourt(s)}`}{s === semaine && !toutesDates ? ` · ${base.length}` : ''}</option>)}
          <option value="tous">Toutes les dates · {horsDate.length}</option>
        </select>
        <Button size="icon" variant="ghost" aria-label="Semaine suivante" disabled={toutesDates} onClick={() => setSemaine(jourSuivant(semaine, 7))}><ChevronRight /></Button>
      </div>
      <select aria-label="Zone" className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-3 text-sm font-semibold" value={zone} onChange={e => setZone(e.target.value)}>
        <option value="">Toutes les zones · {base.length}</option>
        {zones.map(z => <option key={z} value={z}>{z} · {base.filter(r => zoneChantier(r.cp_ville) === z).length}</option>)}
      </select>
    </section>

    <section aria-label="Avancement du portail chantier" className="space-y-3">
      <div className="flex items-center justify-between gap-2"><div><h2 className="font-bold">Avancement du portail chantier</h2><p className="text-sm text-muted-foreground">Les mêmes étapes et les mêmes totaux que sur le téléphone du technicien, toutes dates confondues · actualisation toutes les 30 secondes.</p></div><Button size="sm" variant="outline" disabled={q.isFetching} onClick={() => void q.refetch()}><RotateCcw />Actualiser</Button></div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <button type="button" aria-pressed={!avancement} onClick={() => void navigate({ search: prev => ({ ...prev, avancement: undefined }), replace: true })} className={`rounded-xl border p-3 text-left ${!avancement ? 'border-primary bg-primary/10 ring-2 ring-primary' : 'border-border bg-card'}`}><span className="block text-sm font-semibold">Tous</span><strong className="text-2xl">{perimetrePortail.length}</strong></button>
        {ONGLETS_MISSION.map(o => <button key={o} type="button" aria-pressed={avancement === o} onClick={() => void navigate({ search: prev => ({ ...prev, avancement: o }), replace: true })} className={`rounded-xl border p-3 text-left ${ETAPES_PORTAIL[o].style} ${avancement === o ? 'ring-2 ring-current' : ''}`}><span className="block text-sm font-semibold">{ETAPES_PORTAIL[o].label}</span><strong className="text-2xl">{etapes[o]}</strong></button>)}
      </div>
    </section>

        <section aria-label="Carte des chantiers et affectations" className="min-w-0 space-y-3"><div className="flex items-center justify-between gap-2"><h2 className="font-bold">Carte des chantiers</h2><Button variant="outline" size="sm" onClick={() => setCarteGrande(true)}><Maximize2 />Carte en grand</Button></div>{!carteGrande && carte}<div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{actifs.map(t => <span key={t.id}><span aria-hidden="true" style={{ color: couleurTechnicien(t.nom) }}>● </span>{t.nom}</span>)}<span>● Gris : À affecter</span><span>Bord rouge : problème</span><span>Bord orange : en pause</span></div>{rdvs.length > markers.length && <p className="text-xs text-muted-foreground">{rdvs.length - markers.length} adresse(s) sans position sur la carte</p>}</section>

    <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <section className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-bold">{rdvs.length} rendez-vous</h2><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy || !affectables.length} onClick={() => selectionner(affectables.map(r => r.id))}><Check />Sélectionner la zone</Button>{selected.length > 0 && <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSelected([])}>Tout désélectionner</Button>}</div></div>
        {q.isPending && <p className="text-muted-foreground">Chargement des chantiers…</p>}
        {!q.isPending && !rdvs.length && <p className="py-8 text-muted-foreground">Aucun chantier pour cette sélection.</p>}
        {!toutesDates ? joursAffiches.map(cle => {
          const duJour = rdvs.filter(r => dateJour(r.date_debut) === cle);
          const villesDuJour = [...new Set(duJour.map(r => villeChantier(r.cp_ville)))].sort((a, b) => a.localeCompare(b, 'fr'));
          if (!duJour.length) return null;
          return <details key={cle} open={cle === dateJour(new Date().toISOString()) || joursAffiches.filter(c => rdvs.some(r => dateJour(r.date_debut) === c)).length <= 2} className="space-y-3">
            <summary className="cursor-pointer flex flex-wrap items-center gap-2 border-b border-border pb-2 text-lg font-bold capitalize"><CalendarDays className="size-4 text-muted-foreground" />{libelleJour(cle)}<span className="text-sm font-normal text-muted-foreground">{duJour.length} chantier(s)</span><ChevronRight className="size-4"/></summary>
            {!duJour.length && <p className="rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">Aucun chantier ce jour.</p>}
            {villesDuJour.map(ville => <GroupeVille key={ville} ville={ville} groupe={duJour.filter(r => villeChantier(r.cp_ville) === ville)} selected={selected} busy={busy} techniciens={techniciens} onToggle={toggle} onSelectionner={selectionner} />)}
          </details>;
        }) : villes.map(ville => <GroupeVille key={ville} ville={ville} groupe={rdvs.filter(r => villeChantier(r.cp_ville) === ville)} selected={selected} busy={busy} techniciens={techniciens} onToggle={toggle} onSelectionner={selectionner} />)}
      </section>
      <aside className="min-w-0 space-y-5 xl:sticky xl:top-5">

        <section className="space-y-3 border-y border-border py-4"><h2 className="text-lg font-bold text-primary">{selected.length} chantier(s) sélectionné(s)</h2><label className="block text-sm font-semibold">Affecter à<select aria-label="Technicien à affecter" value={affectation} onChange={e => setAffectation(e.target.value)} className="mt-1 block w-full min-w-0 rounded-md border border-border bg-background p-3"><option value="">Retirer l’affectation terrain</option>{actifs.map(t => <option value={t.id} key={t.id}>{t.nom}</option>)}</select></label><label className="block text-sm font-semibold">Tournée<select aria-label="Tournée d’affectation" value={tour} onChange={e => setTour(e.target.value)} className="mt-1 block w-full min-w-0 rounded-md border border-border bg-background p-3"><option value="nouvelle">Nouvelle tournée commune</option><option value="conserver">Conserver les tournées existantes</option>{tours.map((t, i) => { const r = tous.find(r => r.tournee_id === t); return <option key={t} value={t}>Tournée {i + 1} · {r ? dateLisible(r.date_debut) : ''} · {r?.client_nom}</option>; })}</select></label><Button className="w-full whitespace-normal" disabled={busy || !selected.length} onClick={() => void enregistrer()}><Check />{busy ? 'Enregistrement…' : `Affecter ${selected.length} rendez-vous`}</Button><TelechargerDossierRetour className="w-full whitespace-normal" disabled={busy || !selected.length} chantiers={tous.filter(r => selected.includes(r.id)).map(r => ({ id: r.id, client_nom: r.client_nom, adresse: r.adresse, cp_ville: r.cp_ville, date_debut: r.date_debut, statut: r.statut, partenaire: r.partenaire, reseau_client: r.reseau_client, technicien: techniciens.find(t => t.id === r.mission_technicien_id)?.nom ?? r.technicien }))} label={`Télécharger ${selected.length} dossier${selected.length > 1 ? 's' : ''}`} /></section>
      </aside>
    </div>

    <section id="acces-terrain" className="scroll-mt-6 space-y-4 border-t border-border pt-5"><h2 className="text-xl font-bold">Inviter un technicien</h2><form className="grid gap-3 sm:grid-cols-3" onSubmit={e => { e.preventDefault(); void run(async () => { await inviter({ data: { nom, telephone: tel.trim() || null } }); setNom(''); setTel(''); toast.success('Accès personnel créé : partagez son lien avec le technicien.'); }); }}><label className="text-sm">Nom<input aria-label="Nom du technicien" required minLength={2} value={nom} onChange={e => setNom(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2" /></label><label className="text-sm">Téléphone<input type="tel" aria-label="Téléphone du technicien" value={tel} onChange={e => setTel(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background p-2" /></label><Button className="self-end" disabled={busy || !nom.trim()}><UserPlus />Créer l’invitation</Button></form>
      <details><summary className="cursor-pointer py-2 font-bold">Gérer les techniciens · {techniciens.length}</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">{techniciens.map(t => <article key={t.id} className="min-w-0 space-y-3 rounded-lg border border-border bg-card p-4"><div className="flex justify-between gap-2"><div className="min-w-0"><h3 className="break-words text-lg font-bold">{t.nom}</h3><p className="text-sm text-muted-foreground">{t.telephone ?? 'Téléphone non renseigné'}</p></div><span className="text-sm text-primary">{t.actif ? 'Actif' : 'Révoqué'}</span></div><div className="flex flex-wrap gap-2">{t.actif && <><Button variant="outline" size="sm" onClick={() => void navigator.clipboard.writeText(lienInvitationMission(t.token)).then(() => toast.success('Lien irvetechnologie.fr copié.')).catch(() => toast.error('Copie impossible sur cet appareil.'))}><Copy />Copier le lien</Button><Button variant="outline" size="sm" asChild><a href={lienInvitationMission(t.token)} target="_blank" rel="noreferrer"><Link2 />Ouvrir</a></Button><Button variant="outline" size="sm" disabled={busy} onClick={() => { if (window.confirm(`Révoquer l’accès de ${t.nom} ?`)) void run(() => revoquer({ data: { id: t.id, nouveau_lien: false } })); }}><ShieldOff />Révoquer</Button></>}<Button variant="ghost" size="sm" disabled={busy} onClick={() => { if (window.confirm('Créer un nouveau lien et invalider les anciennes sessions ?')) void run(() => revoquer({ data: { id: t.id, nouveau_lien: true } })); }}><RotateCcw />Nouveau lien</Button><Button variant="ghost" size="sm" className="text-destructive" disabled={busy} onClick={() => { if (window.confirm(`Supprimer définitivement ${t.nom} ? Son lien d’accès ne fonctionnera plus.`)) void run(async () => { await supprimer({ data: { id: t.id } }); toast.success(`${t.nom} supprimé.`); }); }}><Trash2 />Supprimer</Button></div></article>)}</div></details>
    </section>
    {carteGrande && <div role="dialog" aria-modal="true" aria-label="Carte d’affectation en grand" className="fixed inset-0 z-50 overflow-y-auto bg-background p-4"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-bold">Carte des chantiers · {selected.length} sélectionné(s)</h2><Button variant="outline" onClick={() => setCarteGrande(false)}><X />Fermer la carte</Button></div>{carte}</div>}
   </main></ProShell>;
}

type Rdv = Awaited<ReturnType<typeof gestionTechniciens>>['rdvs'][number];
type Technicien = Awaited<ReturnType<typeof gestionTechniciens>>['techniciens'][number];
const ETAPES_PORTAIL: Record<OngletMission, { label: string; style: string }> = {
  a_faire: { label: 'À faire', style: 'border-blue-600/40 bg-blue-600/10 text-blue-700 dark:text-blue-300' },
  en_cours: { label: 'En cours', style: 'border-amber-500/50 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  a_replanifier: { label: 'À replanifier', style: 'border-orange-500/50 bg-orange-500/10 text-orange-700 dark:text-orange-300' },
  probleme: { label: 'En pause / Problème', style: 'border-red-600/40 bg-red-600/10 text-red-700 dark:text-red-300' },
  termine: { label: 'Terminé', style: 'border-green-600/40 bg-green-600/10 text-green-700 dark:text-green-300' },
};

/** Un groupe de chantiers d'une même ville, affiché sous le jour correspondant. */
function GroupeVille({ ville, groupe, selected, busy, techniciens, onToggle, onSelectionner }: { ville: string; groupe: Rdv[]; selected: string[]; busy: boolean; techniciens: Technicien[]; onToggle: (id: string) => void; onSelectionner: (ids: string[]) => void }) {
  return <section className="space-y-2">
    <div className="flex items-center justify-between gap-2 border-b border-border pb-2"><h3 className="flex items-center gap-2 font-bold"><MapPin className="size-4 text-muted-foreground" />{ville} <span className="text-sm font-normal text-muted-foreground">{groupe.length}</span></h3><Button size="sm" variant="ghost" disabled={busy} onClick={() => onSelectionner(groupe.map(r => r.id))}>Sélectionner la ville</Button></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">{groupe.map(r => { const etat = styleStatut(statutAffiche(r)); const coche = selected.includes(r.id); return <article key={r.id} className={`min-w-0 rounded-xl border border-l-4 p-4 ${etat.fond} ${etat.bordureGauche} ${coche ? 'ring-2 ring-primary' : ''}`}>
      <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" aria-label={`Sélectionner ${r.client_nom}`} checked={coche} disabled={busy || !missionModifiable(r.statut, r.termine_at)} onChange={() => onToggle(r.id)} className="mt-1 size-5 shrink-0 accent-primary" /><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center justify-between gap-2"><strong className="break-words text-lg text-primary">{r.client_nom}</strong><span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${etat.badge}`}><span className={`size-1.5 rounded-full ${etat.point}`} />{etat.label}</span></span><span className="mt-2 flex items-center gap-2 text-sm font-semibold"><CalendarDays className="size-4 shrink-0" />{dateLisible(r.date_debut)}</span><span className="mt-2 block break-words text-sm">{r.adresse}</span><span className="block text-sm text-muted-foreground">{r.cp_ville}</span><span className="mt-2 block text-xs text-muted-foreground">{[libelleTypeChantier(r.type, r.nature_dossier), r.reseau_client, r.partenaire].filter(Boolean).join(' · ')}</span></span></label>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-sm"><span className="flex items-center gap-2"><Users className="size-4 text-muted-foreground" />{techniciens.find(t => t.id === r.mission_technicien_id)?.nom ?? 'Non affecté au portail'}</span><div className="flex items-center gap-2">{coche && <span className="font-bold text-primary">Étape {selected.indexOf(r.id) + 1}</span>}<TelechargerDossierRetour chantiers={[{ id: r.id, client_nom: r.client_nom, adresse: r.adresse, cp_ville: r.cp_ville, date_debut: r.date_debut, statut: r.statut, partenaire: r.partenaire, reseau_client: r.reseau_client, technicien: techniciens.find(t => t.id === r.mission_technicien_id)?.nom ?? r.technicien }]} label="Dossier" variant="ghost" /></div></div>
    </article>; })}</div>
  </section>;
}
