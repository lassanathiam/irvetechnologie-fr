import { useEnvoiConfirme } from "@/lib/confirm-envoi";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ClipboardCheck, FileUp, Loader2, Printer, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { ProShell } from "@/components/ProShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SignaturePad } from "@/components/SignaturePad";
import { RapportDonneurDoc } from "@/components/RapportDonneurDoc";
import { RapportOriginalDoc } from "@/components/RapportOriginalDoc";
import { TelechargerPv } from "@/components/TelechargerPv";
import {
  analyserFeuilleRapport,
  creerModeleJetable,
  enregistrerRapportRempli,
  envoyerPvAuClient,
  envoyerRapportRempli,
  getRapportChantier,
} from "@/lib/rapport-modeles.functions";
import { pvPourReseau, normaliserStructure, valeursConformite } from "@/lib/rapport-modeles";
import { estTotal } from "@/lib/cri-total";
import { smsLien } from "@/lib/contact-client";
import { PartagerLienRapport } from "@/components/PartagerLienRapport";
import { lienClientPv } from '@/lib/lien-pv';

export const Route = createFileRoute("/_authenticated/chantier-rapport/$rdvId")({
  head: () => ({
    meta: [
      { title: "Rapport du donneur d'ordre — IRVE Technologie" },
      { name: "description", content: "Remplissez et faites signer le rapport du donneur d'ordre sur le chantier." },
      { property: "og:title", content: "Rapport du donneur d'ordre" },
      { property: "og:description", content: "Rapport de chantier signé sur téléphone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RapportChantierPage,
});

type Val = string | boolean | null;
type ModeleRow = {
  id: string;
  nom: string;
  donneur_ordre: string;
  logo_data: string | null;
  email_destinataire: string | null;
  structure: unknown;
};

function RapportChantierPage() {
  return (
    <ProShell>
      <RapportChantierPageInner />
    </ProShell>
  );
}

function RapportChantierPageInner() {
  const { rdvId } = Route.useParams();
  const qc = useQueryClient();
  const getFn = useServerFn(getRapportChantier);
  const saveFn = useServerFn(enregistrerRapportRempli);
  const sendFn = useEnvoiConfirme(envoyerRapportRempli, "Confirmer l'envoi du rapport de travaux ?");
  const sendClientFn = useEnvoiConfirme(envoyerPvAuClient, "Confirmer l'envoi du PV au client ?");
  const { data, isLoading, error } = useQuery({
    queryKey: ["rapport-chantier", rdvId],
    queryFn: () => getFn({ data: { rendezvous_id: rdvId } }),
  });

  const [modeleId, setModeleId] = useState<string | null>(null);
  const [valeurs, setValeurs] = useState<Record<string, Val>>({});
  const [sigC, setSigC] = useState<string | null>(null);
  const [sigT, setSigT] = useState<string | null>(null);
  // Signatures déjà enregistrées (technicien|client) : sert à l'enregistrement automatique.
  const sigSauvees = useRef("|");
  const [nomClient, setNomClient] = useState("");
  const [technicien, setTechnicien] = useState("");
  const [email, setEmail] = useState("");
  const [emailClient, setEmailClient] = useState("");
  const [rempliId, setRempliId] = useState<string | null>(null);
  const [publicToken, setPublicToken] = useState<string | null>(null);
  const [apercu, setApercu] = useState(false);
  const [modeleLocal, setModeleLocal] = useState<ModeleRow | null>(null);
  const [pvClient, setPvClient] = useState("");
  const [pvBusy, setPvBusy] = useState(false);
  const analyserFn = useServerFn(analyserFeuilleRapport);
  const jetableFn = useServerFn(creerModeleJetable);

  const modele = data?.modeles.find((m) => m.id === modeleId) ?? (data?.modele?.id === modeleId ? data.modele : null) ?? (modeleLocal && modeleLocal.id === modeleId ? modeleLocal : null);

  async function importerPv(file: File) {
    if (!pvClient) {
      toast.error("Choisissez d'abord le client (donneur d'ordre).");
      return;
    }
    if (file.size > 9_000_000) {
      toast.error("Fichier trop lourd (9 Mo maximum).");
      return;
    }
    setPvBusy(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.onerror = () => reject(new Error("Lecture du fichier impossible."));
        r.readAsDataURL(file);
      });
      const analyse = await analyserFn({ data: { data_url: dataUrl } });
      const structure = {
        ...analyse,
        original: { data_url: dataUrl, type: file.type === "application/pdf" ? "pdf" : "image" },
      };
      const saved = await jetableFn({
        data: {
          nom: `PV ${pvClient} — ${data?.rdv.client_nom ?? "chantier"}`,
          donneur_ordre: pvClient,
          structure,
        },
      });
      setModeleLocal(saved as ModeleRow);
      setModeleId(saved.id);
      setValeurs({});
      toast.success("PV prêt : vérifiez les champs préremplis puis complétez.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPvBusy(false);
    }
  }
  const structure = modele ? normaliserStructure(modele.structure) : null;

  // Initialisation depuis le chantier / rapport existant
  useEffect(() => {
    if (!data) return;
    const m = data.modele;
    setModeleId(m?.id ?? null);
    setEmail(data.rempli?.sent_to || m?.email_destinataire || data.email_donneur || "");
    setEmailClient(data.rdv.client_email ?? "");
    const r = data.rempli;
    sigSauvees.current = `${r?.signature_technicien ?? ""}|${r?.signature_client ?? ""}`;
    if (r) {
      setRempliId(r.id);
      setPublicToken(r.public_token ?? null);
      setValeurs((r.valeurs as Record<string, Val>) ?? {});
      setSigC(r.signature_client);
      setSigT(r.signature_technicien);
      setNomClient(r.signataire_nom ?? data.rdv.client_nom);
      setTechnicien(r.technicien ?? data.rdv.technicien ?? "");
    } else {
      setNomClient(data.rdv.client_nom);
      setTechnicien(data.rdv.technicien ?? "");
    }
  }, [data]);

  // Préremplissage automatique des champs connus
  useEffect(() => {
    if (!data || !structure || data.rempli) return;
    const rdv = data.rdv;
    const auto: Record<string, string> = {
      client_nom: rdv.client_nom,
      adresse: [rdv.adresse, rdv.cp_ville].filter(Boolean).join(", "),
      date: new Date(rdv.termine_at ?? Date.now()).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }),
      technicien: rdv.technicien ?? "",
      telephone: rdv.client_telephone ?? "",
      entreprise: "IRVE Technologie",
      projet: rdv.designation || rdv.titre || "",
      phase: /tri/i.test(rdv.phase_installation ?? "") ? "Triphasée" : rdv.phase_installation ? "Monophasée" : "",
      ville: (rdv.cp_ville ?? "").replace(/^\s*\d{5}\s*/, ""),
      installation: rdv.type === "maintenance" ? "" : "1",
      maintenance: rdv.type === "maintenance" ? "1" : "",
    };
    setValeurs((v) => {
      const n = { ...v };
      for (const s of structure.sections)
        for (const c of s.champs) if (c.auto && n[c.id] == null) n[c.id] = c.type === "case" ? auto[c.auto] === "1" : auto[c.auto] ?? null;
      for (const [k, val] of Object.entries(valeursConformite(structure, auto.date ?? ""))) if (n[k] == null) n[k] = val;
      return n;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, modeleId]);

  const save = useMutation({
    mutationFn: () =>
      modeleId ? saveFn({
        data: {
          id: rempliId,
          modele_id: modeleId,
          rendezvous_id: rdvId,
          valeurs,
          signature_client: sigC,
          signature_technicien: sigT,
          signataire_nom: nomClient,
          technicien,
        },
      }) : Promise.reject(new Error("Choisissez un modèle de rapport.")),
    onSuccess: (r) => {
      setRempliId(r.id);
      setPublicToken(r.public_token ?? null);
      qc.invalidateQueries({ queryKey: ["rapport-chantier", rdvId] });
      qc.invalidateQueries({ queryKey: ["pv-signe-chantier", rdvId] });
      toast.success(sigC && sigT ? "PV signé — enregistré dans le retour travaux" : "Brouillon enregistré");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const send = useMutation({
    mutationFn: async () => {
      const r = await save.mutateAsync();
      return sendFn({ data: { id: r.id, destinataire: email } });
    },
    onSuccess: () => {
      toast.success("Rapport envoyé avec les photos");
      qc.invalidateQueries({ queryKey: ["rapport-chantier", rdvId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const sendClient = useMutation({
    mutationFn: async () => {
      const r = await save.mutateAsync();
      return sendClientFn({ data: { id: r.id, destinataire: emailClient } });
    },
    onSuccess: () => toast.success("PV envoyé au client"),
    onError: (e: Error) => toast.error(e.message),
  });

  // Enregistrement automatique dès qu'une signature est posée : plus besoin de toucher « Enregistrer ».
  // Une signature effacée n'est pas enregistrée (on attend la nouvelle) : l'ancienne reste conservée.
  useEffect(() => {
    if (!data || !modeleId || (!sigC && !sigT) || save.isPending) return;
    const cle = `${sigT ?? ""}|${sigC ?? ""}`;
    if (cle === sigSauvees.current) return;
    const [dejaT, dejaC] = sigSauvees.current.split("|");
    if ((dejaT && !sigT) || (dejaC && !sigC)) return;
    const t = setTimeout(() => {
      sigSauvees.current = cle;
      save.mutate();
    }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sigC, sigT, modeleId, data, save.isPending]);

  if (isLoading) return <Loader2 className="m-6 h-6 w-6 animate-spin" />;
  if (error || !data) return <p className="p-6 text-destructive">{(error as Error)?.message ?? "Chantier introuvable."}</p>;

  const set = (id: string, v: Val) => setValeurs((x) => ({ ...x, [id]: v }));
  const signe = Boolean(sigC && sigT);
  const nbSignatures = (sigT ? 1 : 0) + (sigC ? 1 : 0);

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-24">
      <Link to="/planning" className="inline-flex items-center gap-1 text-sm text-muted-foreground print:hidden">
        <ArrowLeft className="h-4 w-4" /> Planning
      </Link>
      <div className="print:hidden">
        <h1 className="pro-title text-2xl">Rapport — {data.rdv.client_nom}</h1>
        <p className="text-sm text-muted-foreground">
          {data.rdv.partenaire ? `Donneur d'ordre : ${data.rdv.partenaire}` : "Aucun donneur d'ordre indiqué"}
          {data.rempli?.sent_at ? ` · envoyé le ${new Date(data.rempli.sent_at).toLocaleString("fr-FR")}` : ""}
        </p>
        <p className={`mt-1 text-sm font-semibold ${nbSignatures === 2 ? "text-emerald-600" : nbSignatures === 1 ? "text-amber-600" : "text-muted-foreground"}`}>
          Signatures : {nbSignatures} sur 2
          {nbSignatures === 1 ? (sigT ? " — technicien seulement" : " — client seulement") : ""}
          {" · téléchargement possible dans tous les cas"}
        </p>
      </div>

      {modele && <div className="flex flex-wrap gap-2 print:hidden">
        <PartagerLienRapport nom={nomClient || data.rdv.client_nom} telephone={data.rdv.client_telephone} email={emailClient} signatureDemandee={!sigC}
          obtenirLien={async () => {
            const r = await save.mutateAsync();
            return lienClientPv('https://irvetechnologie.fr', r.public_token, sigC);
          }}
          envoyerEmail={async (destinataire) => {
            const r = await save.mutateAsync();
            return sendClientFn({ data: { id: r.id, destinataire } });
          }} />
        {apercu && <Button variant="outline" onClick={() => setApercu(false)}>Modifier les cases</Button>}
      </div>}

      {!pvPourReseau(data.rdv.reseau_client) && !data.rempli?.signature_client && !data.rempli?.signature_technicien && <div className="neo-dashboard-panel space-y-3 rounded-lg border border-border p-3 print:hidden">
        <h2 className="text-sm font-bold">Importer un PV juste pour ce chantier</h2>
        <p className="text-xs text-muted-foreground">
          Photo ou PDF de la feuille papier : elle reste telle quelle, vous la remplissez dessus. Rien n'est enregistré comme modèle réutilisable.
        </p>
        <label className="block text-sm">Client (donneur d'ordre)
          <select
            value={pvClient}
            onChange={(e) => setPvClient(e.target.value)}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          >
            <option value="">— Choisir —</option>
            {(data.donneurs ?? []).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <label className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-primary text-sm font-semibold ${pvBusy ? "opacity-50" : ""}`}>
          {pvBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          {pvBusy ? "Lecture de la feuille…" : "Prendre en photo ou choisir le PV"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="hidden"
            disabled={pvBusy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void importerPv(f);
            }}
          />
        </label>
      </div>}

      {estTotal(data.rdv.reseau_client) && (
        <div className="rounded-lg border border-primary/40 bg-primary/10 p-3 print:hidden">
          <p className="text-sm font-semibold">Client TotalEnergies : remplissez le PV ENSIO ci-dessous. Le compte rendu TotalEnergies reste disponible en complément avec les photos et le débrief.</p>
          <Button asChild className="mt-2 h-12 w-full text-base font-bold">
            <Link to="/chantier-cri-total/$rdvId" params={{ rdvId: data.rdv.id }}><ClipboardCheck /> Ouvrir le compte rendu TotalEnergies</Link>
          </Button>
        </div>
      )}
      {(() => { const pv = pvPourReseau(data.rdv.reseau_client); return pv?.kind === "crm" ? <p className="rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm font-semibold print:hidden">Client {data.rdv.reseau_client} : pas de PV papier, à remplir dans {pv.outil}.</p> : !modele && !estTotal(data.rdv.reseau_client) ? <p className="rounded-lg border border-border p-3 text-sm print:hidden">PV à choisir dans la liste ci-dessous.</p> : null; })()}
      {pvPourReseau(data.rdv.reseau_client)?.kind === 'crm' && !data.rempli ? null : !data.modeles.length && !modele ? (
        <p className="rounded-lg border border-border p-4 text-sm">
          Aucun modèle de rapport. <Link to="/rapports/modeles" className="text-primary underline">Créer un modèle</Link>
        </p>
      ) : (
        <label className="block text-sm print:hidden">Choisir le PV pour ce chantier
          <select
            value={modeleId ?? ""}
            disabled={Boolean(pvPourReseau(data.rdv.reseau_client) || data.rempli?.signature_client || data.rempli?.signature_technicien)}
            onChange={(e) => {
              setModeleId(e.target.value || null);
              setValeurs({});
              setEmail(data.modeles.find((m) => m.id === e.target.value)?.email_destinataire || data.email_donneur || "");
            }}
            className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2"
          >
            <option value="">— Choisir —</option>
            {modele && !data.modeles.some(m=>m.id===modele.id) && <option value={modele.id}>{modele.nom}</option>}
            {data.modeles.map((m) => <option key={m.id} value={m.id}>{m.donneur_ordre} — {m.nom}</option>)}
          </select>
          <span className="mt-1 block text-xs text-muted-foreground">Opérateur : {data.rdv.reseau_client || 'non renseigné'}. {pvPourReseau(data.rdv.reseau_client) ? 'PV déterminé par l’opérateur.' : 'Choisissez le document puis enregistrez le PV.'}</span>
        </label>
      )}

      {modele && structure && (apercu ? (
        <>
          {structure.original ? (
            <RapportOriginalDoc structure={structure} valeurs={valeurs} signatureClient={sigC} signatureTechnicien={sigT} />
          ) : (
            <RapportDonneurDoc structure={structure} logo={modele.logo_data} donneur={modele.donneur_ordre} valeurs={valeurs} signatureClient={sigC} signatureTechnicien={sigT} signataireNom={nomClient} technicien={technicien} signedAt={data.rempli?.signed_at} />
          )}
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" onClick={() => setApercu(false)}>Revenir au formulaire</Button>
            <TelechargerPv
              structure={structure}
              valeurs={valeurs}
              signatureClient={sigC}
              signatureTechnicien={sigT}
              signataireNom={nomClient}
              technicien={technicien}
              signedAt={data.rempli?.signed_at}
              logo={modele.logo_data}
              donneur={modele.donneur_ordre}
              nom={`PV-${data.rdv.client_nom}`}
            />
            <Button variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Imprimer / PDF</Button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg bg-white p-3">
            {modele.logo_data && <img src={modele.logo_data} alt={modele.donneur_ordre} className="h-10 max-w-[140px] object-contain" />}
            <span className="font-bold text-slate-900">{structure.titre}</span>
          </div>
          {structure.sections.map((s, si) => (
            <div key={si} className="neo-dashboard-panel space-y-3 rounded-lg border border-border p-3">
              {s.titre && <h2 className="text-sm font-bold uppercase text-primary">{s.titre}</h2>}
              {s.champs.map((c) => {
                const v = valeurs[c.id];
                if (c.type === "case")
                  return (
                    <label key={c.id} className="flex min-h-11 items-center gap-3 text-sm">
                      <input type="checkbox" className="h-6 w-6" checked={v === true} onChange={(e) => set(c.id, e.target.checked)} />
                      {c.label}
                    </label>
                  );
                if (c.type === "ouinon")
                  return (
                    <div key={c.id} className="text-sm">
                      <div className="mb-1">{c.label}</div>
                      <div className="grid grid-cols-3 gap-2">
                        {[["oui", "Oui"], ["non", "Non"], ["na", "N/A"]].map(([k, l]) => (
                          <button key={k} type="button" onClick={() => set(c.id, k!)} className={`min-h-11 rounded-lg border text-sm font-semibold ${v === k ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>{l}</button>
                        ))}
                      </div>
                    </div>
                  );
                if (c.type === "zone")
                  return (
                    <label key={c.id} className="block text-sm">{c.label}
                      <Textarea value={(v as string) ?? ""} onChange={(e) => set(c.id, e.target.value)} />
                    </label>
                  );
                return (
                  <label key={c.id} className="block text-sm">{c.label}
                    <Input inputMode={c.type === "nombre" ? "decimal" : undefined} value={(v as string) ?? ""} onChange={(e) => set(c.id, e.target.value)} />
                  </label>
                );
              })}
            </div>
          ))}

          <div className="neo-dashboard-panel space-y-3 rounded-lg border border-border p-3">
            <label className="block text-sm">Technicien<Input value={technicien} onChange={(e) => setTechnicien(e.target.value)} /></label>
            <SignaturePad label="Signature technicien" value={sigT} onChange={setSigT} />
            <label className="block text-sm">Nom du client signataire<Input value={nomClient} onChange={(e) => setNomClient(e.target.value)} /></label>
            <SignaturePad label="Signature client" value={sigC} onChange={setSigC} />
            {!sigC && (
              <Button
                variant="outline"
                className="w-full"
                disabled={save.isPending}
                onClick={async () => {
                  const r = await save.mutateAsync();
                  const lien = `${window.location.origin}/signer-pv/${r.public_token}`;
                  const msg = `Bonjour ${nomClient}, merci de signer le PV de réception de votre borne : ${lien}\nIRVE Technologie`;
                  const sms = smsLien(data.rdv.client_telephone, msg);
                  if (!sms) {
                    await navigator.clipboard?.writeText(lien).catch(() => {});
                    toast.info("Pas de numéro mobile : lien copié, collez-le dans un SMS.");
                    return;
                  }
                  if (!window.confirm(`Ouvrir un SMS vers ${data.rdv.client_telephone} avec le lien de signature ?`)) return;
                  window.location.href = sms;
                }}
              >
                <Send className="h-4 w-4" /> Faire signer le client par SMS
              </Button>
            )}
          </div>

          <label className="block text-sm">Envoyer à
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email du donneur d'ordre" />
          </label>

          {(
            <div className="neo-dashboard-panel space-y-3 rounded-lg border border-border p-3">
              <h2 className="text-sm font-bold">{sigC ? 'Envoyer le PV au client' : 'Faire signer le PV à distance'}</h2>
              {!sigC && <p className="text-sm text-muted-foreground">Si le client ne peut pas signer sur place, envoyez-lui le lien par SMS ou email.</p>}
              <label className="block text-sm">Email du client
                <Input type="email" value={emailClient} onChange={(e) => setEmailClient(e.target.value)} placeholder="email du client" />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" disabled={!emailClient || sendClient.isPending} onClick={() => sendClient.mutate()}>
                  {sendClient.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Envoyer par email
                </Button>
                <Button
                  variant="outline"
                  onClick={async () => {
                    const token = publicToken ?? (await save.mutateAsync()).public_token;
                    const lien = lienClientPv('https://irvetechnologie.fr', token, sigC);
                    const msg = sigC ? `Bonjour ${nomClient}, voici votre PV de réception signé : ${lien}\nIRVE Technologie` : `Bonjour ${nomClient}, merci de signer votre PV de réception : ${lien}\nIRVE Technologie`;
                    const sms = smsLien(data.rdv.client_telephone, msg);
                    if (!sms) {
                      await navigator.clipboard?.writeText(lien).catch(() => {});
                      toast.info("Pas de numéro mobile : lien copié, collez-le dans un SMS.");
                      return;
                    }
                    if (!window.confirm(`Ouvrir un SMS vers ${data.rdv.client_telephone} avec le lien du PV ?`)) return;
                    window.location.href = sms;
                  }}
                >
                  <Send className="h-4 w-4" /> Envoyer par SMS
                </Button>
              </div>
            </div>
          )}

          <div className="sticky bottom-2 flex flex-wrap gap-2 rounded-lg bg-background/90 p-2 backdrop-blur">
            <Button variant="outline" onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Enregistrer
            </Button>
            <Button variant="outline" onClick={() => setApercu(true)}><Printer className="h-4 w-4" /> Aperçu</Button>
            <TelechargerPv
              structure={structure}
              valeurs={valeurs}
              signatureClient={sigC}
              signatureTechnicien={sigT}
              signataireNom={nomClient}
              technicien={technicien}
              signedAt={data.rempli?.signed_at}
              logo={modele.logo_data}
              donneur={modele.donneur_ordre}
              nom={`PV-${data.rdv.client_nom}`}
            />
            <Button className="flex-1" disabled={!signe || !email || send.isPending} onClick={() => send.mutate()}>
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Signé : envoyer avec les photos
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
