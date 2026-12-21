/** Motif facultatif saisi avant de démarrer : transmis au donneur d'ordre avec l'heure réelle de démarrage. */
export default function MotifRetardDemarrage({ valeur, onChange }: { valeur: string; onChange: (v: string) => void }) {
  return (
    <label className="mt-3 block text-sm font-semibold">
      Motif de démarrage tardif (facultatif)
      <input
        aria-label="Motif de démarrage tardif"
        type="text"
        maxLength={300}
        value={valeur}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Ex. : rendez-vous décalé à 10 h"
        className="mt-2 min-h-11 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm font-normal sm:text-base"
      />
      <span className="mt-1 block text-xs font-normal text-muted-foreground">À remplir seulement en cas de retard : le motif est indiqué au donneur d’ordre avec l’heure de démarrage.</span>
    </label>
  );
}
