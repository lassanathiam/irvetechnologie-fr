import { Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CalendarDays, FileText, FolderOpen, HardHat, Upload, UserPlus } from "lucide-react";

const encart = "rounded-xl border border-border bg-card p-4 space-y-3";
const bouton = "inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm font-semibold text-primary";

function Etape({ numero, titre, children }: { numero: number; titre: string; children: React.ReactNode }) {
  return <section className={encart}><h2 className="flex items-center gap-2 font-bold"><span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm text-primary-foreground">{numero}</span>{titre}</h2>{children}</section>;
}

/** Guide autonome du donneur d'ordre : les mêmes gestes que dans les rubriques réelles. */
export function TutorielPartenaire({ token }: { token: string }) {
  const lien = (rubrique: string) => ({ to: "/partenaire/$token" as const, params: { token }, search: { rubrique } });
  return <div className="space-y-5">
    <section className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <p className="flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="size-5" />Tutoriel de votre espace</p>
      <h1 className="mt-2 text-2xl font-extrabold">Créer, documenter et affecter vos chantiers.</h1>
      <p className="mt-2 text-sm text-muted-foreground">Les chantiers « confiés à IRVE Technologie » sont gérés par IRVE. Les « chantiers internes » sont réalisés par votre propre équipe, sans facturation ni demande d’action chez IRVE.</p>
    </section>

    <Etape numero={1} titre="Ouvrir le dossier d’un chantier">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Ouvrez <strong className="text-foreground">Planning</strong>.</li><li>Dans <strong className="text-foreground">Chantiers planifiés</strong>, repérez le client.</li><li>Le téléphone, l’email, le créneau et les fiches sont visibles sur la carte.</li><li>Cliquez sur <strong className="text-foreground">Ouvrir le dossier</strong> pour voir aussi les photos, le matériel et les montants.</li></ol>
      <Link {...lien("planning")} className={bouton}><FolderOpen className="size-4" />Aller aux chantiers planifiés<ArrowRight className="size-4" /></Link>
    </Etape>

    <Etape numero={2} titre="Ajouter ou ouvrir une fiche technique">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Sur la carte du chantier, cliquez sur <strong className="text-foreground">Ajouter une fiche technique</strong> pour joindre un PDF, un tableur ou une photo.</li><li>Pour plusieurs fiches, ouvrez <strong className="text-foreground">Imports</strong> : les correspondances certaines sont proposées automatiquement.</li><li>Après rangement, cliquez sur le <strong className="text-foreground">nom de la fiche</strong> dans le chantier pour l’ouvrir.</li></ol>
      <div className="flex flex-wrap gap-2"><Link {...lien("planning")} className={bouton}><FileText className="size-4" />Ajouter depuis un chantier</Link><Link {...lien("imports")} className={bouton}><Upload className="size-4" />Importer plusieurs fiches</Link></div>
    </Etape>

    <Etape numero={3} titre="Inviter vos techniciens">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Ouvrez <strong className="text-foreground">Équipe</strong>, saisissez le nom du technicien puis cliquez sur <strong className="text-foreground">Inviter</strong>.</li><li>Envoyez-lui son lien avec <strong className="text-foreground">Copier le lien</strong> ou <strong className="text-foreground">WhatsApp</strong>.</li><li>À la première ouverture, il choisit son code à 6 chiffres et peut installer l’application.</li></ol>
      <Link {...lien("equipe")} className={bouton}><UserPlus className="size-4" />Inviter un technicien<ArrowRight className="size-4" /></Link>
    </Etape>

    <Etape numero={4} titre="Créer vos rendez-vous internes">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Pour un seul chantier : <strong className="text-foreground">Planning → Nouveau dossier → Chantier interne</strong>.</li><li>Pour plusieurs rendez-vous : <strong className="text-foreground">Imports → Planning interne · mon équipe</strong>, puis relisez les dates et heures avant d’enregistrer.</li><li>Ces rendez-vous arrivent directement dans votre espace, sans passer par la boîte de réception d’IRVE.</li></ol>
      <div className="flex flex-wrap gap-2"><Link to="/partenaire/$token" params={{ token }} search={{ rubrique: "planning", nouveau: "interne" }} className={bouton}><CalendarDays className="size-4" />Nouveau chantier interne</Link><Link {...lien("imports")} className={bouton}><Upload className="size-4" />Importer un planning</Link></div>
    </Etape>

    <Etape numero={5} titre="Affecter un chantier à votre technicien">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground"><li>Ouvrez <strong className="text-foreground">Planning → Chantiers planifiés</strong>.</li><li>Sur un chantier marqué <strong className="text-foreground">Chantier interne · votre équipe</strong>, utilisez la liste <strong className="text-foreground">Technicien affecté</strong>.</li><li>Choisissez le technicien : l’affectation est enregistrée immédiatement. Vous pouvez aussi la faire depuis <strong className="text-foreground">Équipe</strong>.</li></ol>
      <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Sans technicien invité, le chantier propose d’abord « Inviter un technicien ». Seuls vos chantiers internes peuvent être affectés par vous.</p>
      <div className="flex flex-wrap gap-2"><Link {...lien("planning")} className={bouton}><HardHat className="size-4" />Affecter depuis Planning</Link><Link {...lien("equipe")} className={bouton}>Affecter depuis Équipe<ArrowRight className="size-4" /></Link></div>
    </Etape>
  </div>;
}
