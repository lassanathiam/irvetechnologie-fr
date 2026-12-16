import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { BellRing, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog';
import { enregistrerPushMission } from '@/lib/mission-terrain.functions';
import { abonnementSiAutorise, abonnerNavigateur, etatPushNavigateur } from '@/lib/push-navigateur';
import { doitProposerPush } from '@/lib/mission-push';

const CLE = 'irve-push-plus-tard';

/** Petite fenêtre proposant au technicien d'accepter les notifications sur son téléphone. */
export function MissionPushInvite({ token, session }: { token: string; session: string }) {
  const [ouvert, setOuvert] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const enregistrer = useServerFn(enregistrerPushMission);
  const ref = useRef(enregistrer);
  ref.current = enregistrer;

  useEffect(() => {
    let actif = true;
    (async () => {
      // Téléphone déjà autorisé : on le rattache (ou on répare l'abonnement expiré) sans rien demander.
      const sub = await abonnementSiAutorise();
      if (sub) { await ref.current({ data: { token, session, ...sub } }); return; }
      const etat = await etatPushNavigateur();
      if (etat !== 'inactif') return;
      const reporte = Number(localStorage.getItem(CLE)) || null;
      if (actif && doitProposerPush(reporte, Date.now())) setOuvert(true);
    })().catch(() => undefined);
    return () => { actif = false; };
  }, [token, session]);

  const plusTard = () => { localStorage.setItem(CLE, String(Date.now())); setOuvert(false); };
  const activer = async () => {
    setOccupe(true);
    try {
      const sub = await abonnerNavigateur();
      if (!sub) { toast.error('Notifications refusées. Vous pourrez les autoriser dans les réglages du téléphone.'); plusTard(); return; }
      await enregistrer({ data: { token, session, ...sub } });
      toast.success('Notifications activées sur ce téléphone');
      setOuvert(false);
    } catch (e) {
      toast.error(`Activation impossible : ${e instanceof Error ? e.message : 'erreur'}`);
    } finally { setOccupe(false); }
  };

  return <Dialog open={ouvert} onOpenChange={(o) => { if (!o) plusTard(); }}>
    <DialogContent className="pro-shell max-w-sm">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2"><BellRing className="h-5 w-5 text-primary" />Recevoir les notifications ?</DialogTitle>
        <DialogDescription>Votre téléphone sonnera quand un chantier vous est affecté, reprogrammé ou annulé, même application fermée.</DialogDescription>
      </DialogHeader>
      <DialogFooter className="gap-2">
        <Button variant="ghost" onClick={plusTard} disabled={occupe}>Plus tard</Button>
        <Button onClick={() => void activer()} disabled={occupe}>{occupe && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Activer les notifications</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
