import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { documentsSousTraitantEquipe, lienDocumentSousTraitantEquipe, reglerFactureSousTraitant } from "@/lib/partenaires.functions";
import { libelleCategorie, piecesManquantes, validitePiece } from "@/lib/documents-sous-traitant";
import { EchangesSousTraitant } from "@/components/EchangesSousTraitant";

const eur = (n: number | null | undefined) => (n == null ? "—" : `${Number(n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € HT`);
const jour = (d: string | null) => (d ? new Date(d).toLocaleDateString("fr-FR") : "—");

/** Équipe : pièces administratives et factures déposées par un sous-traitant, jamais visibles des donneurs d'ordre. */
export function DocumentsSousTraitantEquipe({ id }: { id: string }) {
  const charger = useServerFn(documentsSousTraitantEquipe);
  const ouvrir = useServerFn(lienDocumentSousTraitantEquipe);
  const regler = useServerFn(reglerFactureSousTraitant);
  const [ouvert, setOuvert] = useState(false);
  const [erreur, setErreur] = useState("");
  const q = useQuery({ queryKey: ["documents-sous-traitant", id], queryFn: () => charger({ data: { partenaire_id: id } }) });
  const docs = q.data?.documents ?? [];
  const pieces = docs.filter((d) => d.categorie !== "facture");
  const factures = docs.filter((d) => d.categorie === "facture");
  const manquantes = q.data ? piecesManquantes(pieces) : [];
  const aRegler = factures.filter((f) => !f.paye_at);
  const nom = (rid: string) => { const c = q.data?.chantiers.find((x) => x.id === rid); return c ? `${c.client_nom}${c.cp_ville ? ` (${c.cp_ville})` : ""}` : "chantier"; };

  async function agir(fn: () => Promise<unknown>) {
    setErreur("");
    try { await fn(); } catch { setErreur("Action impossible. Réessayez."); }
  }

  return (
    <div className="mt-2 rounded-lg border border-border bg-muted/30 p-3 text-xs">
      <p>
        <strong>Dossier administratif :</strong>{" "}
        {q.isPending ? "…" : manquantes.length ? <span className="font-semibold text-orange-600 dark:text-orange-400">manque {manquantes.map((p) => p.label).join(", ")}</span> : <span className="font-semibold text-emerald-600 dark:text-emerald-400">complet</span>}
        {" · "}<strong>{aRegler.length}</strong> facture{aRegler.length > 1 ? "s" : ""} à régler{aRegler.length ? ` (${eur(aRegler.reduce((s, f) => s + Number(f.montant_ht ?? 0), 0))})` : ""}{" "}
        <button type="button" className="underline hover:text-primary" onClick={() => setOuvert((o) => !o)}>{ouvert ? "fermer" : "voir"}</button>
      </p>
      {ouvert && (
        <div className="mt-3 space-y-3">
          <EchangesSousTraitant acces={{ partenaire_id: id }} />
          {erreur && <p role="alert" className="text-destructive">{erreur}</p>}
          <div>
            <p className="font-semibold">Pièces déposées</p>
            {pieces.length === 0 ? <p className="text-muted-foreground">Aucune pièce déposée pour le moment.</p> : (
              <ul className="mt-1 space-y-1">
                {pieces.map((d) => {
                  const v = validitePiece(d.expire_le);
                  return (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2 py-1.5">
                      <span>{libelleCategorie(d.categorie)} · déposé le {jour(d.created_at)}{d.expire_le ? <span className={v === "expiree" ? "font-semibold text-destructive" : v === "bientot" ? "font-semibold text-orange-600 dark:text-orange-400" : ""}> · {v === "expiree" ? "expiré le" : "valable jusqu’au"} {jour(d.expire_le)}</span> : null}</span>
                      <button type="button" className="underline hover:text-primary" onClick={() => void agir(async () => { window.open(await ouvrir({ data: { id: d.id } }), "_blank", "noopener"); })}>Ouvrir</button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div>
            <p className="font-semibold">Factures du sous-traitant</p>
            {factures.length === 0 ? <p className="text-muted-foreground">Aucune facture déposée pour le moment.</p> : (
              <ul className="mt-1 space-y-1">
                {factures.map((f) => (
                  <li key={f.id} className="rounded-md border border-border bg-card px-2 py-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span><strong>Facture {f.numero}</strong> · {eur(f.montant_ht)} · déposée le {jour(f.created_at)} · {f.paye_at ? <span className="font-semibold text-emerald-600 dark:text-emerald-400">payée le {jour(f.paye_at)}</span> : <span className="font-semibold text-orange-600 dark:text-orange-400">à régler</span>}</span>
                      <span className="flex gap-3">
                        <button type="button" className="underline hover:text-primary" onClick={() => void agir(async () => { window.open(await ouvrir({ data: { id: f.id } }), "_blank", "noopener"); })}>Ouvrir</button>
                        <button type="button" className="underline hover:text-primary" onClick={() => { if (window.confirm(f.paye_at ? "Annuler le règlement de cette facture ?" : `Confirmer le règlement de la facture ${f.numero ?? ""} ?`)) void agir(async () => { await regler({ data: { id: f.id, payee: !f.paye_at } }); await q.refetch(); }); }}>{f.paye_at ? "Annuler le règlement" : "Marquer payée"}</button>
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">Chantiers : {f.rendezvous_ids.map(nom).join(" · ")}</p>
                    {(() => {
                      const siens = (q.data?.chantiers ?? []).filter((c) => f.rendezvous_ids.includes(c.id));
                      const attendu = Math.round(siens.reduce((t, c) => t + Number(c.montant_sous_traitant_ht ?? 0), 0) * 100) / 100;
                      const ecarts = siens.filter((c) => c.ecart !== 0);
                      const juste = Math.abs(attendu - Number(f.montant_ht ?? 0)) <= 0.01;
                      return (
                        <>
                          <p className={`mt-1 font-semibold ${juste ? "text-emerald-600 dark:text-emerald-400" : "text-orange-600 dark:text-orange-400"}`}>
                            Rapprochement : part attendue {eur(attendu)} {juste ? "· conforme à la facture" : `· la facture indique ${eur(f.montant_ht)}`}
                          </p>
                          {ecarts.map((c) => (
                            <p key={c.id} className="text-orange-600 dark:text-orange-400">
                              {c.client_nom} : articles saisis sur place {eur(c.part_articles)}, montant prévu {eur(c.montant_sous_traitant_ht)}.
                            </p>
                          ))}
                        </>
                      );
                    })()}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
