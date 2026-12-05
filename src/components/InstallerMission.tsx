import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Download } from 'lucide-react';

type Invite = Event & { prompt: () => Promise<void> };

/**
 * Bandeau d'installation de l'application terrain « IRVE Tech ».
 *
 * Affiché dès l'ouverture du lien terrain (hors mode installé) avec le bouton
 * d'installation directe quand le navigateur le propose et un guide pliable
 * pour iPhone (Safari) et Android (Chrome).
 */
export function InstallerMission() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [installee, setInstallee] = useState(false);
  const [aide, setAide] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    setInstallee(
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
    );
    const handler = (e: Event) => {
      e.preventDefault();
      setInvite(e as Invite);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (installee) return null;

  return (
    <section className="bg-card border border-primary/40 rounded-xl p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Download className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold leading-tight">Télécharger l&apos;application IRVE Tech</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Accès direct à vos missions sur votre téléphone, séparé de l&apos;espace pro.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (invite) void invite.prompt();
            else setAide(true);
          }}
          className="inline-flex items-center gap-2 bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-semibold min-h-10 shrink-0"
        >
          <Download className="h-4 w-4" />
          Installer
        </button>
      </div>
      <button
        type="button"
        aria-expanded={aide}
        onClick={() => setAide((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {aide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        Comment installer sur iPhone (Safari) ou Android
      </button>
      {aide && (
        <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground space-y-1.5">
          <p>
            <strong className="text-foreground">iPhone / iPad (Safari) :</strong> ouvrez ce lien dans{' '}
            <strong className="text-foreground">Safari</strong>, appuyez sur le bouton{' '}
            <strong className="text-foreground">Partager</strong> (carré avec flèche vers le haut) puis sur{' '}
            <strong className="text-foreground">Sur l&apos;écran d&apos;accueil</strong>.
          </p>
          <p>
            <strong className="text-foreground">Android (Chrome) :</strong> appuyez sur{' '}
            <strong className="text-foreground">Installer</strong> ci-dessus, ou ouvrez le menu{' '}
            <strong className="text-foreground">⋮</strong> en haut à droite puis{' '}
            <strong className="text-foreground">Installer l&apos;application</strong>.
          </p>
        </div>
      )}
    </section>
  );
}
