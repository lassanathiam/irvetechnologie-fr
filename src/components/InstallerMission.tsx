import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';

type Invite = Event & { prompt: () => Promise<void>; userChoice?: Promise<{ outcome: string }> };
type FenetreInvite = Window & { __irveInvite?: Invite | null };

/**
 * Bouton d'installation de l'application terrain « IRVE Tech ».
 *
 * L'invitation d'installation du navigateur est captée dès le chargement de la
 * page (script dans l'en-tête de la route mission), avant l'affichage de React,
 * sinon elle est perdue et le bouton ne fait rien.
 */
export function InstallerMission() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [masque, setMasque] = useState(false);
  const [dansAppPro, setDansAppPro] = useState(false);
  const [aide, setAide] = useState<string | null>(null);

  useEffect(() => {
    const w = window as FenetreInvite;
    const nav = navigator as Navigator & { standalone?: boolean };
    const autonome =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
    // IRVE Tech démarre avec ?app=irvetech ; sans ce repère, une fenêtre
    // autonome est l'application espace pro qui a capturé le lien.
    if (new URL(window.location.href).searchParams.get('app') === 'irvetech') sessionStorage.setItem('irve-tech-app', '1');
    const irveTech = sessionStorage.getItem('irve-tech-app') === '1';
    setMasque(autonome && irveTech);
    setDansAppPro(autonome && !irveTech);
    if (w.__irveInvite) setInvite(w.__irveInvite);
    const recu = () => setInvite(w.__irveInvite ?? null);
    const installe = () => setMasque(true);
    window.addEventListener('irve-invite', recu);
    window.addEventListener('appinstalled', installe);
    return () => {
      window.removeEventListener('irve-invite', recu);
      window.removeEventListener('appinstalled', installe);
    };
  }, []);

  if (masque) return null;

  const installer = async () => {
    if (invite) {
      await invite.prompt();
      const choix = await invite.userChoice;
      (window as FenetreInvite).__irveInvite = null;
      setInvite(null);
      if (choix?.outcome === 'accepted') setMasque(true);
      return;
    }
    const ua = navigator.userAgent;
    setAide(
      /iphone|ipad|ipod/i.test(ua)
        ? 'Dans Safari : touchez Partager (carré avec flèche) puis « Sur l’écran d’accueil ».'
        : /samsungbrowser/i.test(ua)
          ? 'Dans Samsung Internet : menu ≡ en bas, puis « Ajouter la page à » → « Écran d’accueil ».'
          : 'Dans Chrome : menu ⋮ en haut à droite, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».',
    );
  };

  if (dansAppPro) {
    const lien = `${window.location.origin}${window.location.pathname}`;
    const versChrome = `intent://${window.location.host}${window.location.pathname}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(lien)};end`;
    return (
      <a
        href={versChrome}
        className="flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl px-4 py-2.5 text-sm font-semibold min-h-11"
      >
        <Download className="h-4 w-4" />
        Installer IRVE Tech (ouvre Chrome)
      </a>
    );
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => void installer()}
        className="flex w-full items-center justify-center gap-2 bg-primary text-primary-foreground rounded-xl px-4 py-2.5 text-sm font-semibold min-h-11"
      >
        <Download className="h-4 w-4" />
        Installer l&apos;application IRVE Tech
      </button>
      {aide && <p className="text-xs text-muted-foreground text-center">{aide}</p>}
    </div>
  );
}
