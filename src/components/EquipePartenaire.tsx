import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Check, Copy, HardHat, KeyRound, MessageCircle, Plus, Trash2, UserPlus, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { equipePartenaire, gererEquipePartenaire } from "@/lib/partenaires.functions";
import { lienInvitationMission } from "@/lib/affectation-zones";
import { messageInvitation } from "@/lib/equipe-partenaire";

const CHAMP = "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm";
const dateCourte = (d: string) => new Date(d).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

type Action = NonNullable<Parameters<typeof gererEquipePartenaire>[0]>["data"];

/** Contractor's own field team: invite technicians with the same private link + 6-digit code, and assign them to the contractor's internal jobs. */
export function EquipePartenaire({ token, session, entreprise }: { token: string; session: string; entreprise: string }) {
  const qc = useQueryClient();
  const lire = useServerFn(equipePartenaire), agir = useServerFn(gererEquipePartenaire);
  const q = useQuery({ queryKey: ["equipe-partenaire", token], queryFn: () => lire({ data: { token, session } }), refetchInterval: 30_000 });
  const [nom, setNom] = useState(""), [telephone, setTelephone] = useState("");
  const [enCours, setEnCours] = useState(false), [erreur, setErreur] = useState<string | null>(null), [copie, setCopie] = useState<string | null>(null);
  const techniciens = q.data?.techniciens ?? [], chantiers = (q.data?.chantiers ?? []).filter((c) => !c.termine_at && !["termine", "realise"].includes(c.statut));
  const actifs = techniciens.filter((t) => t.actif);

  async function lancer(action: Record<string, unknown>, apres?: () => void) {
    setErreur(null);
    setEnCours(true);
    try {
      await agir({ data: { token, session, ...action } as Action });
      apres?.();
      await Promise.all([qc.invalidateQueries({ queryKey: ["equipe-partenaire", token] }), qc.invalidateQueries({ queryKey: ["espace-partenaire", token] })]);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Action impossible. Réessayez.");
    } finally {
      setEnCours(false);
    }
  }
  async function copier(id: string, lien: string) {
    try { await navigator.clipboard.writeText(lien); setCopie(id); } catch { setErreur("Copie impossible : maintenez le doigt sur le lien pour le copier."); }
  }

  return (
    <section className="space-y-5" aria-label="Votre équipe">
      <div className="rounded-2xl border border-teal-500/30 bg-teal-500/5 p-5">
        <h1 className="flex items-center gap-2 text-xl font-extrabold"><HardHat className="size-5 text-teal-600" />Votre équipe</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Invitez vos techniciens : chacun reçoit un lien privé, choisit son code à 6 chiffres et installe l’application sur son téléphone. Il ne voit que les chantiers internes que vous lui donnez.</p>
        <form className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" onSubmit={(e) => { e.preventDefault(); void lancer({ action: "inviter", nom, telephone: telephone.trim() || null }, () => { setNom(""); setTelephone(""); }); }}>
          <input aria-label="Nom du technicien" required minLength={2} value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Prénom et nom" className={CHAMP} />
          <input aria-label="Téléphone du technicien" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="Téléphone (facultatif)" inputMode="tel" className={CHAMP} />
          <Button type="submit" disabled={enCours || nom.trim().length < 2} className="min-h-11"><UserPlus className="size-4" />Inviter</Button>
        </form>
        {erreur && <p role="alert" className="mt-3 text-sm font-semibold text-destructive">{erreur}</p>}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">Techniciens · {techniciens.length}</h2>
        {q.isLoading ? <p className="text-sm text-muted-foreground">Chargement…</p> : techniciens.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Aucun technicien invité pour l’instant.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {techniciens.map((t) => {
              const lien = lienInvitationMission(t.token);
              return (
                <li key={t.id} className={`min-w-0 space-y-3 rounded-xl border bg-card p-4 ${t.actif ? "border-border" : "border-dashed border-border opacity-70"}`}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold">{t.nom}</p>
                      <p className="text-xs text-muted-foreground">{t.telephone || "Sans téléphone"} · {t.chantiers} chantier{t.chantiers > 1 ? "s" : ""} en cours</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${!t.actif ? "bg-muted text-muted-foreground" : t.code_defini ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{!t.actif ? "Accès retiré" : t.code_defini ? "Actif" : "En attente du code"}</span>
                  </div>
                  {t.actif && <>
                    <p className="break-all rounded-lg bg-muted px-2 py-1.5 text-xs text-muted-foreground">{lien}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button type="button" variant="outline" className="min-h-11" onClick={() => void copier(t.id, lien)}>{copie === t.id ? <Check className="size-4" /> : <Copy className="size-4" />}{copie === t.id ? "Copié" : "Copier le lien"}</Button>
                      <a href={`https://wa.me/?text=${encodeURIComponent(messageInvitation(t.nom, entreprise, lien))}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-emerald-600 px-3 text-sm font-semibold text-white"><MessageCircle className="size-4" />WhatsApp</a>
                    </div>
                  </>}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    {t.actif ? <>
                      <button type="button" disabled={enCours} onClick={() => { if (window.confirm(`Créer un nouveau lien pour ${t.nom} ? L’ancien lien et son code ne fonctionneront plus.`)) void lancer({ action: "nouveau_lien", id: t.id }); }} className="inline-flex min-h-9 items-center gap-1 font-semibold text-primary"><KeyRound className="size-3.5" />Nouveau lien</button>
                      <button type="button" disabled={enCours} onClick={() => { if (window.confirm(`Retirer l’accès de ${t.nom} ?`)) void lancer({ action: "revoquer", id: t.id }); }} className="inline-flex min-h-9 items-center gap-1 font-semibold text-destructive"><UserX className="size-3.5" />Retirer l’accès</button>
                    </> : <>
                      <button type="button" disabled={enCours} onClick={() => void lancer({ action: "reactiver", id: t.id })} className="inline-flex min-h-9 items-center gap-1 font-semibold text-primary"><Check className="size-3.5" />Rendre l’accès</button>
                      <button type="button" disabled={enCours} onClick={() => { if (window.confirm(`Supprimer définitivement ${t.nom} ?`)) void lancer({ action: "supprimer", id: t.id }); }} className="inline-flex min-h-9 items-center gap-1 font-semibold text-destructive"><Trash2 className="size-3.5" />Supprimer</button>
                    </>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <h2 className="min-w-0 text-lg font-bold">Chantiers internes à affecter · {chantiers.length}</h2>
          <Link to="/partenaire/$token" params={{ token }} search={{ rubrique: "planning", nouveau: "interne" }} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground"><Plus className="size-4" />Nouveau chantier</Link>
        </div>
        <p className="text-sm text-muted-foreground">Les chantiers internes sont réalisés par votre équipe. Les chantiers confiés à IRVE Technologie restent affectés par IRVE Technologie.</p>
        {chantiers.length === 0 ? <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Aucun chantier interne ouvert. Créez-en un avec « Nouveau chantier ».</p> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {chantiers.map((c) => (
              <li key={c.id} className={`min-w-0 space-y-2 rounded-xl border border-l-4 bg-card p-4 ${c.mission_technicien_id ? "border-l-emerald-500" : "border-l-fuchsia-500"}`}>
                <p className="truncate font-bold">{c.client_nom}</p>
                <p className="text-xs text-muted-foreground">{[c.adresse, c.cp_ville].filter(Boolean).join(", ")}</p>
                <p className="flex items-center gap-1.5 text-xs font-semibold"><CalendarDays className="size-3.5 text-primary" />{c.date_a_confirmer ? "Date à fixer" : dateCourte(c.date_debut)}</p>
                <label className="block text-xs font-semibold">Technicien affecté
                  <select aria-label={`Technicien affecté à ${c.client_nom}`} disabled={enCours} value={c.mission_technicien_id ?? ""} onChange={(e) => void lancer({ action: "affecter", rendezvous_id: c.id, technicien_id: e.target.value || null })} className={`${CHAMP} mt-1`}>
                    <option value="">À affecter</option>
                    {actifs.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}
                    {c.mission_technicien_id && !actifs.some((t) => t.id === c.mission_technicien_id) && <option value={c.mission_technicien_id}>{techniciens.find((t) => t.id === c.mission_technicien_id)?.nom ?? "Technicien"} (accès retiré)</option>}
                  </select>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
