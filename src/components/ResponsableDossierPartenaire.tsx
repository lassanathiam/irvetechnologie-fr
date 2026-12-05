import { Phone, UserRound } from 'lucide-react';
import { lienAppelTechnicien } from '@/lib/responsable-partenaire';
export function ResponsableDossierPartenaire({ technicien, technicien_telephone }: { technicien?: string | null; technicien_telephone?: string | null }) {
  const nom = technicien?.trim();
  const lien = nom ? lienAppelTechnicien(technicien_telephone) : null;
  return <div className="my-2 rounded-lg border border-primary/20 bg-primary/5 p-2.5 space-y-1">
    <p className="flex items-center gap-2 text-sm font-semibold text-primary"><UserRound className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">Responsable : {nom || 'À affecter'}</span></p>
    {lien ? <a href={lien} className="flex min-h-11 flex-wrap items-center gap-2 text-sm font-semibold text-primary"><Phone className="h-4 w-4 shrink-0" />Appeler {nom}<span className="font-normal"> · {technicien_telephone}</span></a> : nom ? <p className="text-xs text-muted-foreground">Numéro du responsable non disponible.</p> : <p className="text-xs text-muted-foreground">Le responsable apparaîtra dès l’affectation par IRVE.</p>}
  </div>;
}
