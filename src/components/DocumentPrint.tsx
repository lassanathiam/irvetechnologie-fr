import { formatQuantite } from "@/lib/unites";
import { COMPANY, dateFr, euro } from "@/lib/company";
import { acompteAmount, computeTotals, MENTIONS_DEVIS, MENTIONS_FACTURE } from "@/lib/billing";
import { BrandLogo } from "@/components/BrandLogo";
import { CompanySeal } from "@/components/CompanySeal";
import { RibBloc } from "@/components/RibBloc";

export type DocLine = {
  libelle: string;
  description?: string | null;
  quantite: number | string;
  unite?: string | null;
  prix_unitaire: number | string;
  tva: number | string;
};

export type DocHeader = {
  numero: string;
  date_emission: string;
  date_limite: string;
  client_nom: string;
  client_email?: string | null;
  client_telephone?: string | null;
  client_adresse?: string | null;
  client_cp_ville?: string | null;
  objet?: string | null;
  remise_pct: number | string;
  acompte_pct?: number | string | null;
  conditions_paiement?: string | null;
  notes?: string | null;
  numero_ticket?: string | null;
  numero_affaire?: string | null;
  bon_commande?: string | null;
  autoliquidation?: boolean;
};

export type DocSignature = {
  signature_client?: string | null;
  signataire_nom?: string | null;
  signed_at?: string | null;
};

/** Rendu papier A4 partagé pour les devis et les factures. */
export function DocumentPrint({
  type,
  doc,
  items,
  signature,
  accentColor = "#1459d9",
}: {
  type: "devis" | "facture";
  doc: DocHeader;
  items: DocLine[];
  signature?: DocSignature | null;
  accentColor?: string;
}) {
  const lines = items.map((i) => ({
    ...i,
    quantite: Number(i.quantite),
    prix_unitaire: Number(i.prix_unitaire),
    tva: Number(i.tva),
  }));
  const totals = computeTotals(lines, Number(doc.remise_pct) || 0);
  const isFacture = type === "facture";
  const acompte = acompteAmount(totals.total_ttc, Number(doc.acompte_pct) || 0);
  const accent = accentColor || "#1459d9";

  return (
    <div className="print-doc mx-auto w-full max-w-[210mm] overflow-hidden bg-card border border-border rounded-sm p-4 sm:p-5 text-[12px] leading-snug">
      {/* En-tête : émetteur à gauche, client en face à droite */}
      <div className="doc-header grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(200px,38%)] items-start gap-3 pb-2 border-b-2" style={{ borderColor: accent }}>
        <div className="flex min-w-0 items-start gap-4">
          <BrandLogo className="h-14 w-14" />
          <div>
            <div className="text-xl font-extrabold tracking-tight uppercase">
              {COMPANY.raisonSociale}
            </div>
            <div className="text-mono text-[11px] font-bold text-primary uppercase tracking-[0.18em]">
              Borne de l&apos;Ouest
            </div>
            <div
              className="mt-1.5 inline-block border rounded-sm px-2 py-1 text-mono text-[10px] font-bold"
              style={{ borderColor: accent, color: accent }}
            >
              {COMPANY.qualifications}
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              <div>{COMPANY.adresse}</div>
              <div>{COMPANY.cpVille}</div>
              <div className="font-semibold text-foreground">{COMPANY.email}</div>
              <div>{COMPANY.telephone}</div>
              <div className="text-mono text-[10px] pt-1">
                SIRET {COMPANY.siret} · TVA {COMPANY.tva} · {COMPANY.site}
              </div>
            </div>
          </div>
        </div>

        {/* Client en face, à droite */}
        <div className="min-w-0 break-words bg-muted/40 border border-border rounded-sm p-3">
          <div className="text-mono text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em]">
            {isFacture ? "Facturé à" : "Client"}
          </div>
          <div className="mt-1 text-sm font-extrabold tracking-tight">{doc.client_nom}</div>
          <div className="text-[11px] text-muted-foreground mt-1">
            {doc.client_adresse && <div>{doc.client_adresse}</div>}
            {doc.client_cp_ville && <div>{doc.client_cp_ville}</div>}
            {doc.client_email && <div>{doc.client_email}</div>}
            {doc.client_telephone && <div>{doc.client_telephone}</div>}
          </div>
        </div>
      </div>

      {/* Infos du document, juste sous l'en-tête */}
      <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[11px]">
        <div>
          <span className="text-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {isFacture ? "Facture n° " : "Devis n° "}
          </span>
          <span className="text-base font-extrabold tracking-tight">{doc.numero}</span>
        </div>
        <div>
          <span className="text-muted-foreground">Date : </span>
          <span className="font-bold">{dateFr(doc.date_emission)}</span>
        </div>
        <div>
          <span className="text-muted-foreground">
            {isFacture ? "Échéance : " : "Valable jusqu'au : "}
          </span>
          <span className="font-bold">{dateFr(doc.date_limite)}</span>
        </div>
      </div>

      {/* Objet en gras, juste au-dessus des prestations */}
      <div className="mt-2 text-[12px] font-extrabold tracking-tight">
        Objet : {doc.objet || "Installation de borne de recharge"}
      </div>
      {(doc.numero_ticket || doc.numero_affaire || doc.bon_commande) && (
        <div className="mt-2 grid gap-1 sm:grid-cols-3 text-[11px]">
          {doc.numero_ticket && <div><span className="text-muted-foreground">Ticket : </span><strong>{doc.numero_ticket}</strong></div>}
          {doc.bon_commande && <div><span className="text-muted-foreground">Bon de commande : </span><strong>{doc.bon_commande}</strong></div>}
          {doc.numero_affaire && <div><span className="text-muted-foreground">Affaire : </span><strong>{doc.numero_affaire}</strong></div>}
        </div>
      )}

      {/* Lignes */}
      <table className="document-lines mt-3 w-full border-collapse">
        <thead>
          <tr className="bg-muted text-mono text-[10px] font-bold uppercase tracking-[0.14em]">
            <th className="text-left py-1.5 px-2 w-7">#</th>
            <th className="text-left py-1.5 px-2">Prestation</th>
            <th className="text-right py-1.5 px-2 w-14">Qté</th>
            <th className="text-right py-1.5 px-2 w-24">PU HT</th>
            <th className="text-right py-1.5 px-2 w-16">TVA</th>
            <th className="text-right py-1.5 px-2 w-24">Total HT</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, i) => (
            <tr key={i} className="border-b border-border align-top">
              <td data-label="N°" className="py-1.5 px-2 text-mono text-[10px] text-muted-foreground">{i + 1}</td>
              <td data-label="Prestation" className="min-w-0 py-1.5 px-2">
                <div className="break-words font-bold">{line.libelle}</div>
                {line.description && (
                  <div className="whitespace-pre-line break-words text-[10px] leading-snug text-muted-foreground">{line.description}</div>
                )}
              </td>
              <td data-label="Quantité" className="py-1.5 px-2 text-right text-mono font-semibold">{formatQuantite(line.quantite, line.unite)}</td>
              <td data-label="Prix unitaire HT" className="py-1.5 px-2 text-right text-mono">{euro(line.prix_unitaire)}</td>
              <td data-label="TVA" className="py-1.5 px-2 text-right text-mono">{line.tva} %</td>
              <td data-label="Total HT" className="py-1.5 px-2 text-right text-mono font-bold">
                {euro(line.quantite * line.prix_unitaire)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* Totaux */}
      <div className="mt-3 flex justify-end">
        <div className="w-full sm:w-80 space-y-1">
          <TotalRow label="Total HT" value={euro(totals.total_ht_brut)} />
          {totals.total_remise > 0 && (
            <>
              <TotalRow
                label={`Remise ${Number(doc.remise_pct)} %`}
                value={`- ${euro(totals.total_remise)}`}
              />
              <TotalRow label="Total HT net" value={euro(totals.total_ht)} strong />
            </>
          )}
          {totals.total_remise <= 0 && (
            <TotalRow label="Total HT net" value={euro(totals.total_ht)} strong />
          )}
          {totals.tva_par_taux.map((t) => (
            <TotalRow key={t.taux} label={`TVA (${t.taux} %)`} value={euro(t.montant)} />
          ))}
          {doc.autoliquidation && (
            <p className="border border-border p-2 text-[11px] font-bold">
              Autoliquidation — TVA due par le preneur (article 283-2 nonies du CGI).
            </p>
          )}
          <div className="mt-2 bg-muted border border-border rounded-sm px-3 py-2.5 flex items-baseline justify-between">
            <span className="font-extrabold uppercase text-mono text-[11px] tracking-[0.14em]">
              Total TTC
            </span>
            <span className="text-xl font-extrabold" style={{ color: accent }}>
              {euro(totals.total_ttc)}
            </span>
          </div>
          {!isFacture && acompte > 0 && (
            <div className="pt-1 text-[12px] flex justify-between">
              <span className="text-muted-foreground">Acompte {Number(doc.acompte_pct)} %</span>
              <span className="text-mono font-bold">{euro(acompte)}</span>
            </div>
          )}
        </div>
      </div>

      {/* CGV / conditions */}
      <div className="mt-3">
        <div className="space-y-1">
          <div className="text-mono text-[10px] font-bold uppercase tracking-[0.2em]">
            Conditions générales de vente (CGV)
          </div>
          {doc.conditions_paiement && (
            <p className="text-[12px]">
              <span className="font-bold">Modalités de paiement : </span>
              {doc.conditions_paiement}
            </p>
          )}
          {doc.notes && (
            <p className="text-[12px] whitespace-pre-line" style={isFacture ? { color: "#dc2626" } : undefined}>
              <span className="font-bold">Notes : </span>
              {doc.notes}
            </p>
          )}
          <RibBloc className="my-1.5" />
          <ul className="text-[9px] leading-snug text-muted-foreground grid grid-cols-2 gap-x-4 gap-y-0.5">
            {(isFacture ? MENTIONS_FACTURE : MENTIONS_DEVIS).map((m) => (
              <li key={m}>
                <span className="font-bold" style={{ color: accent }}>
                  ·
                </span>{" "}
                {m}
              </li>
            ))}
          </ul>
        </div>

        {/* Signatures côte à côte (horizontal) */}
        {!isFacture && (
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="border-2 rounded-sm p-2" style={{ borderColor: accent }}>
              <div className="text-mono text-[10px] font-extrabold uppercase tracking-[0.14em]" style={{ color: accent }}>
                {signature?.signed_at ? "Devis accepté — bon pour accord" : "Client — bon pour accord"}
              </div>
              {signature?.signature_client ? (
                <div className="mt-1">
                  <img
                    src={signature.signature_client}
                    alt="Signature du client"
                    className="h-12 w-full object-contain object-left"
                  />
                  <div className="text-[10px] text-muted-foreground">
                    {signature.signataire_nom}
                    {signature.signed_at
                      ? ` — signé le ${new Date(signature.signed_at).toLocaleString("fr-FR")}`
                      : null}
                  </div>
                </div>
              ) : signature?.signed_at ? (
                <div className="mt-1 h-12 text-[10px] text-muted-foreground">
                  <div className="font-semibold text-foreground">
                    Accepté par {signature.signataire_nom || "le client"}
                  </div>
                  <div className="mt-0.5">
                    le {new Date(signature.signed_at).toLocaleString("fr-FR")}
                  </div>
                  <div className="mt-0.5">Sans signature manuscrite</div>
                </div>
              ) : (
                <div className="mt-1 h-12 text-[10px] text-muted-foreground">
                  Date &amp; signature
                </div>
              )}
            </div>
            <div className="border border-border rounded-sm p-2">
              <div className="text-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {COMPANY.raisonSociale}
              </div>
              <div className="mt-1">
                <CompanySeal className="h-12 w-full object-contain mx-auto" />
              </div>
              <div className="mt-2 text-[10px] text-muted-foreground text-center">
                Cachet et signature numériques
              </div>
            </div>
          </div>
        )}
      </div>


      {/* Encart de partage */}
      <div className="mt-2 border rounded-sm p-2.5 bg-muted/30 text-[9px] leading-snug" style={{ borderColor: `${accent}66` }}>
        <div className="text-mono text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>
          Recommandez Borne de l'Ouest
        </div>
        <p className="mt-1.5 text-muted-foreground">
          Si quelqu'un de votre entourage a besoin d'installer ou d'entretenir sa borne de recharge,
          partagez notre lien : <span className="font-semibold text-foreground">{COMPANY.siteUrl}</span>
        </p>
        <p className="mt-1 text-muted-foreground">
          Contact : {COMPANY.email} · {COMPANY.telephone}
        </p>
      </div>

    </div>
  );
}

function TotalRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between text-[12px]">
      <span className={strong ? "font-bold" : "text-muted-foreground"}>{label}</span>
      <span className={`text-mono ${strong ? "font-bold" : ""}`}>{value}</span>
    </div>
  );
}
