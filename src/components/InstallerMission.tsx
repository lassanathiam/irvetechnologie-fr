import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

type Invite = Event & { prompt: () => Promise<void> };

/**
 * Bandeau d'installation de l'application terrain.
 *
 * Le technicien garde le même lien : une fois l'application ajoutée à l'écran
 * d'accueil, elle s'ouvre directement sur ses missions et son code à six
 * chiffres suffit. Sur iPhone, le navigateur ne fournit pas d'invite : on
 * affiche la marche à suivre.
 */
export function InstallerMission({ prenom }: { prenom?: string | null }) {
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
    <section className="bg-card border border-border rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold inline-flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" /> Installer l&apos;application
            {prenom ? ` ${prenom}` : ''}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Ajoutez cette application sur votre téléphone : plus besoin de retrouver le lien, votre
            code à six chiffres suffit.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (invite) void invite.prompt();
            else setAide((v) => !v);
          }}
          className="bg-primary text-primary-foreground rounded-sm px-4 py-2.5 text-sm font-semibold min-h-11"
        >
          Installer
        </button>
      </div>
      {aide && !invite && (
        <p className="text-xs text-muted-foreground mt-3">
          Sur iPhone/iPad : bouton « Partager » puis « Sur l&apos;écran d&apos;accueil ». Sur
          Android : menu du navigateur puis « Installer l&apos;application ». Sur ordinateur :
          icône d&apos;installation dans la barre d&apos;adresse.
        </p>
      )}
    </section>
  );
}
