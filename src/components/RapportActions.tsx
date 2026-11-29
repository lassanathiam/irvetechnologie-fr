import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Pencil, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PartagerLienRapport } from "./PartagerLienRapport";
import { CHECK_LABEL, sectionsRapport, type CheckState, type RapportType } from "@/lib/rapport-checklist";
import { getRapport, modifierCasesRapport, envoyerLienRapport } from "@/lib/rapports.functions";
import { useEnvoiConfirme } from "@/lib/confirm-envoi";

export function RapportActions({ rapport }: { rapport: Awaited<ReturnType<typeof getRapport>> }) {
  const qc = useQueryClient();
  const modifier = useServerFn(modifierCasesRapport);
  const envoyer = useEnvoiConfirme(envoyerLienRapport, "Envoyer le lien du rapport avec une copie à votre entreprise ?");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState<Record<string, CheckState>>({});
  const type: RapportType = rapport.type === "assurance" || rapport.type === "controle" ? rapport.type : "conformite";
  async function enregistrer() {
    setBusy(true);
    try {
      await modifier({ data: { id: rapport.id, checklist: checks } });
      await qc.invalidateQueries({ queryKey: ["rapport", rapport.id] });
      setOpen(false);
      toast.success("Cases corrigées. Les signatures sont conservées.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Correction impossible."); }
    finally { setBusy(false); }
  }
  return <>
    <PartagerLienRapport nom={rapport.client_nom} telephone={rapport.client_telephone} email={rapport.client_email ?? ""}
      obtenirLien={async () => `https://irvetechnologie.fr/rapport-intervention/${rapport.public_token}`}
      envoyerEmail={(destinataire) => envoyer({ data: { id: rapport.id, destinataire } })} />
    <Button variant="outline" onClick={() => { setChecks((rapport.checklist ?? {}) as Record<string, CheckState>); setOpen(true); }}><Pencil /> Modifier les cases</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Corriger les cases — {rapport.client_nom}</DialogTitle></DialogHeader>
        {sectionsRapport(type, (rapport.checklist ?? {}) as Record<string, CheckState>).map((s, n) => <section key={`${s.key}-${n}`} className="space-y-3">
          <h2 className="font-semibold text-primary">{s.title}</h2>
          {s.items.map((i) => { const key = `${s.key}.${i.key}`; return <div key={key} className="space-y-2 border-b border-border pb-3">
            <div className="text-sm">{i.label}</div>
            <div className="flex flex-wrap gap-2">{(["ok", "nc", "na"] as const).map((state) => <Button key={state} type="button" size="sm" variant={checks[key] === state ? "default" : "outline"} aria-pressed={checks[key] === state} onClick={() => setChecks((c) => {
              const next = { ...c }; if (next[key] === state) delete next[key]; else next[key] = state; return next;
            })}>{CHECK_LABEL[state]}</Button>)}</div>
          </div>; })}
        </section>)}
        <Button className="sticky bottom-0" disabled={busy} onClick={() => void enregistrer()}><Save /> Enregistrer les corrections</Button>
      </DialogContent>
    </Dialog>
  </>;
}