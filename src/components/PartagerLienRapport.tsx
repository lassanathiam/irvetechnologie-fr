import { useState } from "react";
import { Copy, Mail, Send, Share2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { smsLien } from "@/lib/contact-client";
import { MESSAGE_SIGNATURE_PV } from "@/lib/lien-pv";

export function PartagerLienRapport({ obtenirLien, nom, telephone, email = "", envoyerEmail, signatureDemandee = false }: {
  obtenirLien: () => Promise<string>; nom: string; telephone?: string | null;
  email?: string; envoyerEmail?: (destinataire: string) => Promise<unknown>;
  signatureDemandee?: boolean;
}) {
  const [destinataire, setDestinataire] = useState(email);
  const [busy, setBusy] = useState(false);
  const [lien, setLien] = useState("");
  async function agir(action: "copier" | "sms" | "partager" | "email") {
    setBusy(true);
    try {
      const url = await obtenirLien();
      setLien(url);
      const texte = signatureDemandee ? `Bonjour ${nom},\n\n${MESSAGE_SIGNATURE_PV}\n\n${url}\n\nCordialement,\nL’équipe Borne de l’Ouest — IRVE Technologie` : `Bonjour ${nom}, voici votre rapport de fin de chantier : ${url}\nIRVE Technologie`;
      if (action === "email") {
        if (envoyerEmail) await envoyerEmail(destinataire);
        else {
          if (!window.confirm("Ouvrir un email avec le lien du rapport ?")) return;
          window.location.href = `mailto:${encodeURIComponent(destinataire)}?subject=${encodeURIComponent(signatureDemandee ? "PV de réception des travaux à signer" : "Rapport de fin de chantier")}&body=${encodeURIComponent(texte)}&cc=contacts%40irvetechnologie.fr`;
          return;
        }
        toast.success("Lien du rapport envoyé par email, avec copie à votre entreprise.");
      } else if (action === "sms") {
        const sms = smsLien(telephone, texte);
        if (!sms) throw new Error("Aucun numéro mobile : copiez le lien pour le transmettre.");
        if (window.confirm(`Ouvrir un SMS vers ${telephone} avec le lien du rapport ?`)) window.location.href = sms;
      } else if (action === "partager" && navigator.share) {
        await navigator.share({ title: "Rapport de fin de chantier", text: `Rapport — ${nom}`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Lien copié.");
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) toast.error(e instanceof Error ? e.message : "Partage impossible.");
    } finally { setBusy(false); }
  }
  return <Dialog>
    <DialogTrigger asChild><Button variant="outline"><Send className="h-4 w-4" /> {signatureDemandee ? 'Faire signer par SMS ou email' : 'Envoyer le lien'}</Button></DialogTrigger>
    <DialogContent className="z-[2100] max-w-md">
      <DialogHeader><DialogTitle>Envoyer le rapport — {nom}</DialogTitle></DialogHeader>
      <label className="space-y-2 text-sm">Email du destinataire<Input type="email" value={destinataire} onChange={(e) => setDestinataire(e.target.value)} /></label>
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !destinataire} onClick={() => void agir("email")}><Mail /> Envoyer par email</Button>
        <Button variant="outline" disabled={busy || !telephone} onClick={() => void agir("sms")}><Send /> SMS</Button>
        <Button variant="outline" disabled={busy} onClick={() => void agir("copier")}><Copy /> Copier le lien</Button>
        <Button variant="outline" disabled={busy} onClick={() => void agir("partager")}><Share2 /> Partager</Button>
      </div>
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {lien && <Input aria-label="Lien du rapport" readOnly value={lien} onFocus={(e) => e.target.select()} />}
    </DialogContent>
  </Dialog>;
}