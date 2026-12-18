import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { erreurRegroupement, type AttachementARegrouper } from "@/lib/regroupement-attachements";
import { regrouperAttachements } from "@/lib/regroupement-attachements.functions";
import { nomsAttachement } from "@/lib/attachement-envoi";
import { euro } from "@/lib/company";

export function RegrouperAttachements({ selection, onRegroupe }: { selection: AttachementARegrouper[]; onRegroupe: () => void }) {
  const [ouvert, setOuvert] = useState(false);
  const [commande, setCommande] = useState("");
  const [montant, setMontant] = useState("");
  const [confirme, setConfirme] = useState(false);
  const qc = useQueryClient();
  const fn = useServerFn(regrouperAttachements);
  const total = selection.reduce((s, a) => s + Number(a.total_ht), 0);
  const erreur = erreurRegroupement(selection, commande, montant === "" ? NaN : Number(montant));
  const mutation = useMutation({ mutationFn: fn, onSuccess: async () => {
    toast.success("Un seul attachement pour la commande. Vous pouvez maintenant le transformer en une seule facture.");
    setOuvert(false); onRegroupe();
    await Promise.all(["attachement", "attachements", "attachements-doublons", "suivi-chantiers", "bilan-reception", "commandes-importees", "ensio-a-attacher", "chantiers-a-relier", "dashboard"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
  }, onError: (e) => toast.error(e instanceof Error ? e.message : "Regroupement impossible.") });
  return <><Button size="sm" variant="outline" disabled={selection.length < 2 || mutation.isPending} onClick={() => { setCommande(selection.find((a) => a.bon_commande)?.bon_commande ?? ""); setMontant(""); setConfirme(false); setOuvert(true); }}>Regrouper en une commande</Button>
    <Dialog open={ouvert} onOpenChange={(v) => { if (!mutation.isPending) setOuvert(v); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Regrouper les attachements cochés</DialogTitle><DialogDescription>Une commande = un attachement, puis une facture. Vos chantiers et leurs affectations restent séparés.</DialogDescription></DialogHeader>
      <ul className="space-y-2">{selection.map((a) => <li key={a.id} className="rounded-md border border-border p-2 text-sm"><strong>{a.numero} · {nomsAttachement(a)}</strong><span className="block">{euro(Number(a.total_ht))} HT{a.facture_id ? " · Déjà facturé : non regroupable" : ""}</span></li>)}</ul>
      <p className="font-semibold">Total sélectionné : {euro(total)} HT</p>
      <label className="text-sm">Numéro de commande reçu<Input value={commande} maxLength={120} onChange={(e) => { setCommande(e.target.value); setConfirme(false); }} /></label>
      <label className="text-sm">Montant HT de la commande<Input type="number" min="0" step="0.01" value={montant} onChange={(e) => { setMontant(e.target.value); setConfirme(false); }} /></label>
      <p className="text-sm text-muted-foreground">Les lignes, les noms et les suppléments sont conservés. Les anciens documents unitaires disparaissent et leurs anciens liens ne fonctionneront plus. Le document regroupé sera à envoyer ; aucun email ni facture n’est créé ici.</p>
      {erreur && <p role="status" className="text-sm text-destructive">{erreur}</p>}
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirme} disabled={!!erreur || mutation.isPending} onChange={(e) => setConfirme(e.target.checked)} className="mt-1" />Je confirme le regroupement et la disparition des anciens attachements unitaires.</label>
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" disabled={mutation.isPending} onClick={() => setOuvert(false)}>Annuler</Button><Button disabled={!!erreur || !confirme || mutation.isPending} onClick={() => { const base = selection.find((a) => !a.attachement_initial_id); if (base) mutation.mutate({ data: { ids: selection.map((a) => a.id), base: base.id, commande, montant: Number(montant), confirmer: true } }); }}>{mutation.isPending ? "Regroupement…" : "Confirmer le regroupement"}</Button></div>
    </DialogContent></Dialog></>;
}