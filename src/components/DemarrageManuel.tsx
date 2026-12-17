import { useState } from "react";
import { Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";

const pourChampLocal = (date: Date) =>
  new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export default function DemarrageManuel({
  onDemarrer,
  occupe = false,
  desactive = false,
}: {
  onDemarrer: (iso: string) => void;
  occupe?: boolean;
  desactive?: boolean;
}) {
  const [ouvert, setOuvert] = useState(false);
  const [valeur, setValeur] = useState("");
  const [maximum, setMaximum] = useState("");

  function ouvrir() {
    const maintenant = new Date();
    setValeur(pourChampLocal(maintenant));
    setMaximum(pourChampLocal(maintenant));
    setOuvert(true);
  }

  if (!ouvert) {
    return (
      <Button type="button" variant="outline" className="mt-2 min-h-11 h-auto w-full whitespace-normal px-3 py-2 text-sm font-semibold" disabled={desactive || occupe} onClick={ouvrir}>
        <Clock3 className="shrink-0" /> Démarrer à une heure précise
      </Button>
    );
  }

  return (
    <form
      aria-label="Démarrage à une heure précise"
      className="mt-3 space-y-3 rounded-lg border border-border bg-muted/30 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const date = new Date(valeur);
        if (!valeur || Number.isNaN(date.getTime())) return;
        onDemarrer(date.toISOString());
        setOuvert(false);
      }}
    >
      <label className="block text-sm font-semibold">
        Date et heure réelles d’arrivée
        <input
          aria-label="Date et heure réelles d’arrivée"
          type="datetime-local"
          required
          max={maximum}
          value={valeur}
          onChange={(event) => setValeur(event.target.value)}
          className="mt-2 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm sm:text-base"
        />
      </label>
      <p className="text-xs text-muted-foreground">
        En cas d’oubli du bouton, indiquez votre heure réelle d’arrivée. La durée sur site sera calculée depuis cette heure.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="submit" disabled={desactive || occupe || !valeur} className="min-h-11 h-auto whitespace-normal">
          {occupe ? "Enregistrement…" : "Valider l’heure et démarrer"}
        </Button>
        <Button type="button" variant="outline" disabled={occupe} onClick={() => setOuvert(false)} className="min-h-11">
          Annuler
        </Button>
      </div>
    </form>
  );
}
