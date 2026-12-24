/** Choix explicite : aucun taux n'est imposé aux documents existants. */
export function TauxTva({ value, onChange }: { value: number; onChange: (taux: number) => void }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label className="block text-xs text-muted-foreground">
        TVA %
        <input
          type="number"
          min={0}
          max={100}
          step="0.01"
          value={value}
          onChange={(e) => onChange(Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
          className="mt-1 w-20 bg-input border border-border rounded-sm px-2 py-1.5 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Taux de TVA préremplis">
        {[5.5, 10, 20, 0].map((taux) => (
          <button
            key={taux}
            type="button"
            aria-pressed={value === taux}
            onClick={() => onChange(taux)}
            className={`rounded-sm border px-2 py-1.5 text-xs ${value === taux ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}
          >
            {taux.toLocaleString("fr-FR")} %
          </button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Choisir le taux applicable au chantier.</p>
    </div>
  );
}