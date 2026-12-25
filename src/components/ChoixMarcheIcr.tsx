import { Button } from "@/components/ui/button";
import { MARCHES_ICR, type MarcheIcr } from "@/lib/bordereau-donneur";

export function ChoixMarcheIcr({ value, onChange }: { value: MarcheIcr | null; onChange: (value: MarcheIcr) => void }) {
  return <div className="space-y-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
    <p className="text-sm font-semibold">Bordereau ICR uniquement</p>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Bordereau ICR B2C ou B2B">
      {MARCHES_ICR.map(m => <Button key={m.cle} type="button" variant={value === m.cle ? "default" : "outline"} aria-pressed={value === m.cle} onClick={() => onChange(m.cle)}>{m.label}</Button>)}
    </div>
    <p className="text-xs text-muted-foreground">{value ? "Seuls les articles de ce bordereau sont proposés. Changer ce choix ne modifie pas les lignes déjà saisies." : "Choisissez B2C ou B2B pour afficher les prix. Aucun prix ENSIO ni Axians n’est proposé."}</p>
  </div>;
}