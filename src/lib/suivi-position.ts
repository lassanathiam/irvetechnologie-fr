export type PositionPartagee = { lat: number; lng: number };

export function messageErreurLocalisation(code: number) {
  if (code === 1) return 'Autorisez la localisation dans les réglages du navigateur ou du téléphone, puis réessayez.';
  if (code === 3) return 'Le GPS ne répond pas encore. Placez-vous près d’une fenêtre ou dehors, puis réessayez.';
  return 'Votre position est indisponible. Vérifiez la localisation du téléphone, puis réessayez.';
}

/** Renouvelle une position même à l’arrêt et ordonne les écritures avant la suppression. */
export function suivrePosition(options: {
  gps: Pick<Geolocation, 'watchPosition' | 'clearWatch'>;
  envoyer: (position: PositionPartagee | null) => Promise<unknown>;
  afficher: (position: PositionPartagee | null) => void;
  confirmer: () => void;
  erreur: (message: string) => void;
  programmer?: (action: () => void) => () => void;
}) {
  let arrete = false;
  let dernier: PositionPartagee | null = null;
  let envoiEnCours = false;
  let file = Promise.resolve();
  const envoyer = () => {
    if (arrete || !dernier || envoiEnCours) return;
    const position = dernier;
    envoiEnCours = true;
    file = file.then(async () => {
      if (arrete) return;
      try { await options.envoyer(position); if (!arrete) options.confirmer(); }
      catch (e) { if (!arrete) options.erreur(e instanceof Error ? e.message : 'Partage indisponible.'); }
      finally { envoiEnCours = false; }
    });
  };
  const watch = options.gps.watchPosition(p => {
    if (arrete) return;
    const premier = !dernier;
    dernier = { lat: p.coords.latitude, lng: p.coords.longitude };
    options.afficher(dernier);
    if (premier) envoyer();
  }, e => { if (!arrete) options.erreur(messageErreurLocalisation(e.code)); }, {
    enableHighAccuracy: true, maximumAge: 15_000, timeout: 20_000,
  });
  const annulerIntervalle = (options.programmer ?? (action => {
    const id = setInterval(action, 20_000);
    return () => clearInterval(id);
  }))(envoyer);
  return () => {
    arrete = true;
    options.gps.clearWatch(watch);
    annulerIntervalle();
    options.afficher(null);
    // Une requête déjà partie ne doit pas rétablir le partage après l’arrêt.
    return file.then(() => options.envoyer(null)).catch(() => {});
  };
}