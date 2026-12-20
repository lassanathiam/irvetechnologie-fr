import { Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CATEGORIES_PLANNING, categoriePlanning } from "@/lib/pilotage-planning";
import { facturationPassage, libellePassage, numeroPassage, passageANotreCharge, passagesDuChantier, type ChargePassage, type PassageRdv } from "@/lib/passages-chantier";

type Rdv = PassageRdv & Parameters<typeof categoriePlanning>[0];
const TON = { ok: "text-emerald-600 dark:text-emerald-400", attente: "text-amber-700 dark:text-amber-300", neutre: "text-muted-foreground" } as const;

/** Repère affiché seulement à partir du 2e passage : rang et prise en charge. */
export function PassageBadge({ rdv, tous }: { rdv: Rdv; tous: Rdv[] }) {
  if (!rdv.passage_origine_id) return null;
  const charge = passageANotreCharge(rdv);
  return (
    <span className={`my-1 inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-sm font-bold ${charge ? "border-border bg-card text-muted-foreground" : "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
      <Repeat className="h-4 w-4 shrink-0" />
      <span className="break-words">{libellePassage(numeroPassage(rdv, tous))} · {charge ? "à notre charge" : "à facturer"}</span>
    </span>
  );
}

/** Historique des passages du chantier ouvert, et création du passage suivant avec la question « qui paie ? ». */
export function SuiviPassages({ rdv, tous, onOuvrir, onNouveau, enCours }: {
  rdv: Rdv; tous: Rdv[]; onOuvrir: (id: string) => void; onNouveau: (charge: ChargePassage) => void; enCours?: boolean;
}) {
  const passages = passagesDuChantier(rdv, tous);
  const fini = Boolean(rdv.termine_at) || rdv.statut === "termine" || rdv.statut === "realise";
  const demander = (charge: ChargePassage) => {
    const texte = charge === "a_notre_charge"
      ? "Créer une réintervention À NOTRE CHARGE ?\n\nLe problème vient de nous : ce passage ne sera jamais proposé à la facturation."
      : "Créer un nouveau passage À FACTURER ?\n\nLe problème ne vient pas de nous : ce passage sera proposé à la facturation, à part du précédent.";
    if (window.confirm(texte)) onNouveau(charge);
  };
  return (
    <section aria-label="Suivi des passages" className="mb-5 rounded-lg border border-border bg-card p-3">
      <h3 className="flex items-center gap-2 text-sm font-bold"><Repeat className="h-4 w-4 text-primary" /> Suivi des passages</h3>
      <ol className="mt-2 grid gap-1.5">
        {passages.map((p, i) => {
          const f = facturationPassage(p);
          const etat = CATEGORIES_PLANNING.find((c) => c.id === categoriePlanning(p))?.label ?? p.statut ?? "";
          const actuel = p.id === rdv.id;
          return (
            <li key={p.id}>
              <button type="button" disabled={actuel} onClick={() => onOuvrir(p.id)} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-3 py-2 text-left text-sm ${actuel ? "border-primary bg-primary/10" : "border-border hover:border-primary"}`}>
                <span className="min-w-0">
                  <span className="block font-bold">{libellePassage(i + 1)} · {new Date(p.date_debut).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}{actuel ? " · ce dossier" : ""}</span>
                  <span className="block truncate text-xs text-muted-foreground">{etat}</span>
                </span>
                <span className={`text-right text-xs font-bold ${TON[f.ton]}`}>{f.libelle}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {fini ? (
        <div className="mt-3">
          <p className="text-xs font-semibold text-muted-foreground">Il faut y retourner ? Le problème vient-il de nous ?</p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" disabled={enCours} className="h-auto min-h-11 whitespace-normal border-amber-500 text-sm font-bold text-amber-700 dark:text-amber-300" onClick={() => demander("a_facturer")}>Non · nouveau passage à facturer</Button>
            <Button type="button" variant="outline" disabled={enCours} className="h-auto min-h-11 whitespace-normal text-sm font-bold" onClick={() => demander("a_notre_charge")}>Oui · réintervention à notre charge</Button>
          </div>
        </div>
      ) : passages.length > 1 ? null : <p className="mt-2 text-xs text-muted-foreground">Un nouveau passage se crée une fois ce passage terminé.</p>}
    </section>
  );
}
