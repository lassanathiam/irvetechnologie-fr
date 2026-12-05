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
  const [dansAppPro, setDansAppPro] = useState(false);
  const [android, setAndroid] = useState(false);
  const [aide, setAide] = useState(false);

  useEffect(() => {
    const nav = navigator as Navigator & { standalone?: boolean };
    const autonome =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    // L'application IRVE Tech démarre avec ?app=irvetech ; sans ce repère, une
    // fenêtre autonome est l'application espace pro qui a capturé le lien.
    const url = new URL(window.location.href);
    if (url.searchParams.get('app') === 'irvetech') sessionStorage.setItem('irve-tech-app', '1');
    const irveTech = sessionStorage.getItem('irve-tech-app') === '1';
    setInstallee(autonome && irveTech);
    setDansAppPro(autonome && !irveTech);
    setAndroid(/android/i.test(navigator.userAgent));
    const handler = (e: Event) => {
      e.preventDefault();
      setInvite(e as Invite);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (installee) return null;

  if (dansAppPro) {
    const lien = `${window.location.origin}${window.location.pathname}`;
    const versChrome = `intent://${window.location.host}${window.location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(lien)};end`;
    return (
      <section className="bg-card border border-primary/40 rounded-xl p-3.5 space-y-2.5">
        <p className="text-sm font-bold leading-tight">Ce lien s&apos;est ouvert dans l&apos;application espace pro</p>
        <p className="text-xs text-muted-foreground">
          Pour installer l&apos;application séparée <strong className="text-foreground">IRVE Tech</strong>, ouvrez ce lien dans le navigateur puis appuyez sur Installer.
        </p>
        {android ? (
          <a
            href={versChrome}
            className="inline-flex items-center gap-2 bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-semibold min-h-10"
          >
            <Download className="h-4 w-4" />
            Ouvrir dans Chrome pour installer
          </a>
        ) : (
          <p className="text-xs text-muted-foreground">
            Copiez le lien et collez-le dans <strong className="text-foreground">Safari</strong>.
          </p>
        )}
      </section>
    );
  }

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
            <strong className="text-foreground">Installer l&apos;application</strong> (ou{' '}
            <strong className="text-foreground">Ajouter à l&apos;écran d&apos;accueil</strong>).
          </p>
          <p>
            <strong className="text-foreground">Samsung Internet :</strong> menu{' '}
            <strong className="text-foreground">≡</strong> en bas à droite, puis{' '}
            <strong className="text-foreground">Ajouter la page à</strong> →{' '}
            <strong className="text-foreground">Écran d&apos;accueil</strong>.
          </p>
          <p>
            Si le lien s&apos;ouvre dans l&apos;application espace pro, ouvrez-le plutôt depuis Chrome
            (appui long sur le lien → <strong className="text-foreground">Ouvrir dans Chrome</strong>).
          </p>
        </div>
      )}
    </section>
  );
}
