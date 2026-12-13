import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarClock, ChevronDown, Loader2, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { modifierChantierEspace } from "@/lib/partenaires.functions";
import { TYPES_INTERVENTION, chantierModifiable, libelleTypeIntervention } from "@/lib/modification-espace";
import { statutAffiche } from "@/lib/echec-chantier";
import { styleStatut } from "@/lib/planning-styles";
import { jourParis } from "@/lib/agenda-partenaire";
import { heureParis } from "@/lib/creneau";

export type ChantierCarte = {
  id: string; client_nom: string; client_telephone?: string | null; client_email?: string | null; creneau_fin?: string | null; adresse?: string | null; cp_ville?: string | null;
  date_debut: string; date_a_confirmer?: boolean | null; statut: string; probleme?: boolean | null;
  technicien?: string | null; type?: string | null; demarre_at?: string | null; termine_at?: string | null;
  statut_facturation?: string | null;
};

const CHAMP = "mt-1 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
const jourHeure = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * Carte de rendez-vous unique des espaces partenaire et sous-traitant : repliée par défaut
 * (client, date, ville, état), dépliée au clic avec le détail et la modification du dossier.
 */
export function CarteChantierEspace({ c, token, session, droite, children, modification = true, ouvertInitial = false }: {
  c: ChantierCarte; token: string; session: string; droite?: React.ReactNode; children?: React.ReactNode; modification?: boolean; ouvertInitial?: boolean;
}) {
  const [ouvert, setOuvert] = useState(ouvertInitial);
  const [edition, setEdition] = useState(false);
  const style = styleStatut(statutAffiche(c));
  const tel = c.client_telephone?.trim();
  const mail = c.client_email?.trim();
  return (
    <li className={`rounded-lg border border-l-4 border-border bg-card text-sm ${style.bordureGauche}`}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 px-3 py-2">
        <button type="button" aria-expanded={ouvert} onClick={() => setOuvert((v) => !v)} className="grid min-h-11 min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-left">
          <ChevronDown className={`mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform ${ouvert ? "rotate-180" : ""}`} aria-hidden />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{c.client_nom}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {c.date_a_confirmer ? "Date à confirmer" : jourHeure(c.date_debut)}
              {c.cp_ville ? ` · ${c.cp_ville}` : ""}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {libelleTypeIntervention(c.type)}
              {c.technicien?.trim() ? <> · <strong className="text-foreground">{c.technicien.trim()}</strong></> : null}
            </span>
          </span>
        </button>
        <div className="shrink-0 text-right">
          {droite ?? <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${style.badge}`}>{c.probleme ? "Problème signalé" : style.label}</span>}
        </div>
      </div>
      {ouvert && (
        <div className="space-y-3 border-t border-border px-3 py-3">
          <div className="space-y-1 text-xs">
            <p className="flex items-start gap-1.5"><MapPin className="mt-0.5 size-3.5 shrink-0 text-primary" /><span className="min-w-0 break-words">{[c.adresse, c.cp_ville].filter(Boolean).join(", ") || "Adresse non renseignée"}</span></p>
            <p className="flex items-center gap-1.5"><CalendarClock className="size-3.5 shrink-0 text-primary" />{c.date_a_confirmer ? "Rendez-vous à prendre" : jourHeure(c.date_debut)}{!c.date_a_confirmer && c.creneau_fin ? ` – ${c.creneau_fin.slice(0, 5)}` : ""}</p>
            {tel && <p className="flex items-center gap-1.5"><Phone className="size-3.5 shrink-0 text-primary" /><a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className="font-semibold text-primary">Appeler le client · {tel}</a></p>}
            {!tel && <p className="text-muted-foreground">Téléphone du client non renseigné</p>}
            {mail && <p className="flex items-start gap-1.5"><Mail className="mt-0.5 size-3.5 shrink-0 text-primary" /><a href={`mailto:${mail}`} className="min-w-0 break-all font-semibold text-primary">{mail}</a></p>}
          </div>
          {modification && (chantierModifiable(c) ? (
            edition
              ? <FormulaireModification c={c} token={token} session={session} onFerme={() => setEdition(false)} />
              : <button type="button" onClick={() => setEdition(true)} className="inline-flex min-h-11 items-center gap-2 rounded-md border border-primary px-3 text-sm font-semibold text-primary"><Pencil className="size-4" />Modifier le dossier</button>
          ) : (
            <p className="text-xs text-muted-foreground">Dossier en cours, terminé ou facturé : il ne se modifie plus ici, contactez le bureau.</p>
          ))}
          {children}
        </div>
      )}
    </li>
  );
}

function FormulaireModification({ c, token, session, onFerme }: { c: ChantierCarte; token: string; session: string; onFerme: () => void }) {
  const qc = useQueryClient();
  const modifier = useServerFn(modifierChantierEspace);
  const [type, setType] = useState(TYPES_INTERVENTION.some((t) => t.cle === c.type) ? (c.type as string) : "installation");
  const [adresse, setAdresse] = useState(c.adresse ?? "");
  const [cpVille, setCpVille] = useState(c.cp_ville ?? "");
  const [date, setDate] = useState(c.date_a_confirmer ? "" : jourParis(c.date_debut));
  const [heure, setHeure] = useState(c.date_a_confirmer ? "" : heureParis(c.date_debut));
  const [telephone, setTelephone] = useState(c.client_telephone ?? "");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setErreur(""); setEnvoi(true);
    try {
      await modifier({ data: { token, session, id: c.id, type, adresse: adresse.trim(), cp_ville: cpVille.trim(), date, heure: date ? heure : "", client_telephone: telephone.trim() } });
      await Promise.all(["espace-partenaire", "gestion-sous-traitant", "equipe-partenaire"].map((k) => qc.invalidateQueries({ queryKey: [k, token] })));
      onFerme();
    } catch (err) {
      setErreur(err instanceof Error && err.message && !err.message.startsWith("[") ? err.message : "Modification non enregistrée. Vérifiez les champs.");
    } finally { setEnvoi(false); }
  }

  return (
    <form onSubmit={enregistrer} className="space-y-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
      <p className="text-sm font-bold">Modifier le dossier de {c.client_nom}</p>
      <label className="block text-xs font-semibold">Type d’intervention
        <select value={type} onChange={(e) => setType(e.target.value)} className={CHAMP}>
          {TYPES_INTERVENTION.map((t) => <option key={t.cle} value={t.cle}>{t.label}</option>)}
        </select>
      </label>
      <label className="block text-xs font-semibold">Adresse
        <input required minLength={3} maxLength={300} value={adresse} onChange={(e) => setAdresse(e.target.value)} className={CHAMP} />
      </label>
      <label className="block text-xs font-semibold">Code postal et ville
        <input maxLength={160} value={cpVille} onChange={(e) => setCpVille(e.target.value)} className={CHAMP} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-xs font-semibold">Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={CHAMP} />
        </label>
        <label className="block text-xs font-semibold">Heure
          <input type="time" value={heure} disabled={!date} onChange={(e) => setHeure(e.target.value)} className={CHAMP} />
        </label>
      </div>
      <p className="text-[11px] text-muted-foreground">Laissez la date vide si le rendez-vous reste à prendre.</p>
      <label className="block text-xs font-semibold">Téléphone du client
        <input type="tel" maxLength={40} value={telephone} onChange={(e) => setTelephone(e.target.value)} className={CHAMP} />
      </label>
      {erreur && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-2 text-xs text-destructive">{erreur}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={envoi} className="inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">{envoi && <Loader2 className="size-4 animate-spin" />}Enregistrer</button>
        <button type="button" disabled={envoi} onClick={onFerme} className="min-h-11 rounded-md border border-border px-4 text-sm font-semibold">Annuler</button>
      </div>
    </form>
  );
}
