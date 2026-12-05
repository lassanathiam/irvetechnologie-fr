import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "./ui/button";

export const MISSION_BLUE_CONTROL = "border-mission-date bg-mission-step-background text-mission-date hover:bg-mission-step-ring hover:text-mission-date focus-visible:ring-mission-date dark:border-mission-date-label dark:bg-mission-step-ring-dark dark:text-mission-date-label dark:hover:bg-mission-step-border-dark dark:hover:text-mission-date-label";

/** Même commande et même bleu dans le Planning et l'accès technicien. */
export function DetailsMissionButton({ ouvert, onToggle, voisins = false }: {
  ouvert: boolean;
  onToggle: () => void;
  voisins?: boolean;
}) {
  return <Button type="button" variant="outline" className={`mb-5 h-auto min-h-12 w-full justify-between gap-2 whitespace-normal rounded-lg px-4 py-2 text-left font-bold ${MISSION_BLUE_CONTROL}`} aria-expanded={ouvert} onClick={onToggle}>
    <span className="min-w-0">Plus de détails<span className="block text-xs font-normal">Affectation, client, documents, à facturer, matériel{voisins ? ", voisins" : ""}</span></span>
    {ouvert ? <ChevronUp className="h-5 w-5 shrink-0" /> : <ChevronDown className="h-5 w-5 shrink-0" />}
  </Button>;
}