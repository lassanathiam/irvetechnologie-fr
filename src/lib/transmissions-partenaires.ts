export const TRANSMISSION_STATUTS = { en_attente: 'À vérifier par IRVE', traite: 'Traité par IRVE', refuse: 'À corriger' } as const;

/** Un planning interne appartient à l'organisation du partenaire : aucune action n'est demandée à IRVE. */
export function notificationEquipeTransmission(interne: boolean) {
  return !interne;
}

export function choixTransmissionValide(nature: string, modeIntegration: string, interne: boolean) {
  return !interne || (nature === 'planning' && modeIntegration === 'direct');
}

export function transmissionRecevable(nature: string, nom: string, taille: number, chantier: string | null) {
  if (!['planning', 'fiche'].includes(nature)) return false;
  if (taille <= 0 || taille > 8 * 1024 * 1024) return false;
  if (!/\.(pdf|xlsx|xls|ods|csv|txt|png|jpe?g|webp)$/i.test(nom)) return false;
  return nature !== 'fiche' || Boolean(chantier);
}

/** Convertit une heure saisie à Paris sans dépendre du fuseau du navigateur. */
export function dateParisImport(valeur: string): string | null {
 if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valeur)) return null;
 const utc = Date.parse(valeur+'Z'); if(!Number.isFinite(utc)) return null;
 let instant=utc;
 for(let i=0;i<2;i++) {
  const p=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant));
  const get=(type:string)=>p.find(x=>x.type===type)?.value ?? '';
  const local=Date.parse(`${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:00Z`);
  instant += utc-local;
 }
 return new Date(instant).toISOString();
}
