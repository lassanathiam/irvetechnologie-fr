import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Plus, Trash2 } from "lucide-react";
import { listBordereau } from "@/lib/bordereau.functions";
import { euro } from "@/lib/company";
import { ChoixMarcheIcr } from "@/components/ChoixMarcheIcr";
import { prixIcrParMarche, type MarcheIcr, cleBordereau, prixDuClient } from "@/lib/bordereau-donneur";
import { Button } from "@/components/ui/button";
import {
  ARTICLE_DEPLACEMENT_TS,
  ARTICLE_TS_SUPPLEMENTAIRE,
  TYPES_MAINTENANCE,
  articlePoseBorne,
  articlePourMaintenance,
  totalPreAttachementHt,
  type MaintenanceType,
  type PreAttachementArticle,
} from "@/lib/pre-attachement";

type Props = {
  catalogueFourni?: { id: string; actif: boolean; donneur_ordre: string; reference: string | null; libelle: string; prix_unitaire: number; unite: string; section: string | null }[];
  maintenance: boolean;
  puissanceBorne?: string | null;
  partenaire?: string | null;
  maintenanceType: MaintenanceType | null;
  onMaintenanceTypeChange: (t: MaintenanceType | null) => void;
  articles: PreAttachementArticle[];
  onArticlesChange: (next: PreAttachementArticle[]) => void;
};

export default function PreAttachementRetour({
  maintenance,
  puissanceBorne,
  partenaire,
  maintenanceType,
  onMaintenanceTypeChange,
  articles,
  onArticlesChange,
  catalogueFourni,
}: Props) {
  const bordereauFn = useServerFn(listBordereau);
  const bordereau = useQuery({
    queryKey: ["bordereau-prestations"],
    queryFn: () => bordereauFn(),
    staleTime: 5 * 60 * 1000,
    enabled: catalogueFourni === undefined,
  });
  const [marcheIcr, setMarcheIcr] = useState<MarcheIcr | null>(null);
  const [selectionBordereau, setSelectionBordereau] = useState("");

  // Chaque client a son bordereau : les prix d'un client ne sont jamais proposés sur le chantier d'un autre.
  const cleDonneur = cleBordereau(partenaire);
  const catalogue = useMemo(
    () => { const prix = prixDuClient((catalogueFourni ?? bordereau.data ?? []) as any[], partenaire); return cleDonneur === "icr" ? prixIcrParMarche(prix, marcheIcr) : prix; },
    [catalogueFourni, bordereau.data, partenaire, cleDonneur, marcheIcr],
  );
  /** Les raccourcis à prix fixes (pose 300 €, déplacement 100 €, TS 150 €) sont ceux d'ENSIO : jamais sur un chantier ICR. */
  const raccourcis = cleDonneur !== "icr";

  const aCode = (code: string) => articles.some((a) => a.code === code);

  function toggleArticle(art: PreAttachementArticle) {
    if (aCode(art.code)) {
      onArticlesChange(articles.filter((a) => a.code !== art.code));
    } else {
      onArticlesChange([...articles, art]);
    }
  }

  function choisirTypeMaintenance(id: MaintenanceType) {
    const deja = maintenanceType === id;
    const sansAncien = articles.filter((a) => !a.code.startsWith("maint_"));
    if (deja) {
      onMaintenanceTypeChange(null);
      onArticlesChange(sansAncien);
      return;
    }
    onMaintenanceTypeChange(id);
    onArticlesChange([articlePourMaintenance(id), ...sansAncien]);
  }

  function ajouterDepuisBordereau() {
    const found = catalogue.find((l: any) => l.id === selectionBordereau);
    if (!found) return;
    const code = `bord_${found.id}`;
    if (!aCode(code)) {
      onArticlesChange([
        ...articles,
        {
          code,
          libelle: String(found.libelle).split(" — ")[0] || String(found.libelle),
          quantite: 1,
          prix_unitaire: Number(found.prix_unitaire) || 0,
          unite: found.unite ?? "u",
          tes: cleDonneur === "icr"
            ? !/^1\s—/.test(String(found.section ?? ""))
            : /suppl|ts|déplacement|deplacement/i.test(`${found.section ?? ""} ${found.libelle ?? ""}`),
        },
      ]);
    }
    setSelectionBordereau("");
  }

  function majArticle(code: string, patch: Partial<PreAttachementArticle>) {
    onArticlesChange(articles.map((a) => (a.code === code ? { ...a, ...patch } : a)));
  }

  const poseIcr = catalogue.find((l: any) => l.reference === (/(11|22)/.test(puissanceBorne ?? "") ? "1.2" : "1.1"));
  const pose: PreAttachementArticle | null = raccourcis
    ? articlePoseBorne(puissanceBorne)
    : poseIcr
      ? { code: `bord_${poseIcr.id}`, libelle: String(poseIcr.libelle).split(" — ")[0] || "Installation borne", quantite: 1, prix_unitaire: Number(poseIcr.prix_unitaire) || 0, unite: poseIcr.unite ?? "u", tes: false }
      : null;
  const total = totalPreAttachementHt(articles);

  return (
    <div className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-foreground">Pré-attachement — articles réalisés</p>
          <p className="text-xs text-muted-foreground">
            Cochez ce qui a été fait aujourd&apos;hui (même en cas de passage incomplet) : tout sera repris automatiquement dans l&apos;attachement.
          </p>
        </div>
        {articles.length > 0 && (
          <span className="rounded-md bg-primary/15 px-2.5 py-1 text-xs font-bold text-primary">
            Total HT : {euro(total)}
          </span>
        )}
      </div>

      {maintenance ? !raccourcis ? null : (
        <div className="mt-3">
          <p className="text-xs font-semibold text-muted-foreground">Type de maintenance réalisée</p>
          <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
            {TYPES_MAINTENANCE.map((t) => {
              const actif = maintenanceType === t.id;
              return (
                <Button variant="outline"
                  key={t.id}
                  type="button"
                  onClick={() => choisirTypeMaintenance(t.id)}
                  className={`flex h-auto min-h-16 whitespace-normal items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition ${
                    actif
                      ? "border-primary bg-primary/15 text-foreground"
                      : "border-border bg-background text-foreground hover:border-primary/50"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{t.label}</span>
                    <span className="block text-xs text-muted-foreground">{t.detail}</span>
                  </span>
                  <span className="shrink-0 text-xs font-bold text-primary">
                    {actif && <Check className="mb-0.5 ml-auto h-3.5 w-3.5" />}
                    {t.prix_ht} €
                  </span>
                </Button>
              );
            })}
          </div>
        </div>
      ) : !pose ? null : (
        <div className="mt-3">
          <label className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-semibold">
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={aCode(pose.code)}
                onChange={() => toggleArticle(pose)}
                className="h-5 w-5"
              />
              {pose.libelle}
            </span>
            <span className="text-xs font-bold text-primary">{pose.prix_unitaire} € HT</span>
          </label>
        </div>
      )}

      {raccourcis && <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aCode(ARTICLE_DEPLACEMENT_TS.code)}
              onChange={() => toggleArticle(ARTICLE_DEPLACEMENT_TS)}
              className="h-5 w-5"
            />
            Forfait déplacement
          </span>
          <span className="text-xs font-bold text-primary">100 € HT</span>
        </label>
        <label className="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={aCode(ARTICLE_TS_SUPPLEMENTAIRE.code)}
              onChange={() => toggleArticle(ARTICLE_TS_SUPPLEMENTAIRE)}
              className="h-5 w-5"
            />
            TS supplémentaire
          </span>
          <span className="text-xs font-bold text-primary">150 € HT</span>
        </label>
      </div>}

      {cleDonneur === "icr" && <ChoixMarcheIcr value={marcheIcr} onChange={v => { setMarcheIcr(v); setSelectionBordereau(""); }} />}
      {catalogue.length > 0 && (
        <div className="mt-3 flex gap-2">
          <select
            value={selectionBordereau}
            onChange={(e) => setSelectionBordereau(e.target.value)}
            aria-label="Ajouter un article du bordereau"
            className="min-h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 text-sm"
          >
            <option value="">{cleDonneur === "icr" ? "Ajouter un article du bordereau ICR…" : "Ajouter un autre article du bordereau…"}</option>
            {catalogue.map((l: any) => (
              <option key={l.id} value={l.id}>
                {l.reference ? `${l.reference} · ` : ""}{String(l.libelle).slice(0, 70)} ({Number(l.prix_unitaire)} €)
              </option>
            ))}
          </select>
          <Button variant="outline"
            type="button"
            onClick={ajouterDepuisBordereau}
            disabled={!selectionBordereau}
            className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-primary bg-primary/10 px-3 text-xs font-bold text-primary disabled:opacity-40"
          >
            <Plus className="h-4 w-4" /> Ajouter
          </Button>
        </div>
      )}

      {articles.length > 0 && (
        <div className="mt-3 grid gap-2">
          {articles.map((a) => (
            <div key={a.code} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background p-2 text-xs">
              <span className="min-w-0 flex-1 font-semibold text-foreground">
                {a.libelle}
                {a.tes ? <span className="ml-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">TS</span> : null}
              </span>
              <label className="flex items-center gap-1 text-muted-foreground">
                Qté
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={a.quantite}
                  onChange={(e) => majArticle(a.code, { quantite: Math.max(0.5, Number(e.target.value) || 1) })}
                  className="h-8 w-16 rounded border border-border bg-card px-1.5 text-right text-xs font-semibold text-foreground"
                />
              </label>
              <label className="flex items-center gap-1 text-muted-foreground">
                PU €
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={a.prix_unitaire}
                  onChange={(e) => majArticle(a.code, { prix_unitaire: Math.max(0, Number(e.target.value) || 0) })}
                  className="h-8 w-20 rounded border border-border bg-card px-1.5 text-right text-xs font-semibold text-foreground"
                />
              </label>
              <Button variant="ghost" size="icon"
                type="button"
                onClick={() => onArticlesChange(articles.filter((x) => x.code !== a.code))}
                aria-label={`Retirer ${a.libelle}`}
                className="grid h-8 w-8 place-items-center rounded border border-border text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}