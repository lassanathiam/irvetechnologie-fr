import { avecSurchargeSeo } from "@/lib/sorank/rendu";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, useRef, type ChangeEvent } from "react";
import { ArrowRight, Camera, Check, Upload, X, Zap, CableCar, PanelTop, Plus, ChevronLeft, ChevronRight, Loader2, Gauge } from "lucide-react";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";
import { submitDemande } from "@/lib/demande.functions";
import { uploadDemandePhoto } from "@/lib/photos.functions";
import { compressImage } from "@/lib/image-compress";
import { ABONNEMENTS_KVA, PUISSANCES_BORNE, alerteAbonnement } from "@/lib/rapport-checklist";
import { trouverBorne } from "@/lib/bornes-catalogue";
import { lireOrigineLead } from "@/lib/lead-source";
import { suivreDemandeEnvoyee } from "@/lib/analytics";

const SECTEURS_PRO = [
  "Syndic / copropriété",
  "Entreprise avec parking",
  "Hôtel / restaurant / commerce",
  "Garage / concession",
  "Collectivité",
  "Autre activité",
];

type Formule = "serenite" | "premium" | "pro";
const FORMULES: Record<Formule, { label: string; price: string }> = {
  serenite: { label: "Sérénité", price: "149 € TTC/an" },
  premium: { label: "Sérénité+", price: "290 € TTC/an" },
  pro: { label: "Pro / Flotte", price: "Sur devis" },
};

type TypeDemande = "raccordement" | "intervention" | "maintenance" | "souscription";
const TYPES_DEMANDE: { v: TypeDemande; label: string }[] = [
  { v: "raccordement", label: "Installer une borne" },
  { v: "intervention", label: "Dépanner une borne" },
  { v: "maintenance", label: "Entretenir une borne" },
  { v: "souscription", label: "Souscription à une formule" },
];

export const Route = createFileRoute("/demande")({
  validateSearch: (search: Record<string, unknown>): { formule?: Formule; borne?: string; puissance?: string; kva?: string; phase?: string; distance?: number; bien?: string; nb?: number; notes?: string; profil?: "particulier" | "professionnel"; secteur?: string } => {
    const out: { formule?: Formule; borne?: string; puissance?: string; kva?: string; phase?: string; distance?: number; bien?: string; nb?: number; notes?: string; profil?: "particulier" | "professionnel"; secteur?: string } = {};
    const f = search.formule;
    if (f === "serenite" || f === "premium" || f === "pro") out.formule = f;
    const b = search.borne;
    if (typeof b === "string" && trouverBorne(b)) out.borne = b;
    const str = (k: string) => (typeof search[k] === "string" ? (search[k] as string).slice(0, 1500) : undefined);
    if (PUISSANCES_BORNE.includes(str("puissance") ?? "")) out.puissance = str("puissance");
    if (ABONNEMENTS_KVA.includes(str("kva") ?? "")) out.kva = str("kva");
    if (["Monophasé", "Triphasé"].includes(str("phase") ?? "")) out.phase = str("phase");
    const d = Number(search.distance); if (d > 0) out.distance = Math.round(d);
    const n = Number(search.nb); if (n > 0) out.nb = Math.round(n);
    out.bien = str("bien"); out.notes = str("notes");
    const pr = search.profil;
    if (pr === "particulier" || pr === "professionnel") out.profil = pr;
    if (SECTEURS_PRO.includes(str("secteur") ?? "")) out.secteur = str("secteur");
    return out;
  },
  head: avecSurchargeSeo(() => ({
    links: [{ rel: "canonical", href: "https://irvetechnologie.fr/demande" }],
    meta: [
      { property: "og:url", content: "https://irvetechnologie.fr/demande" },
      { title: "Devis gratuit pour votre borne — Borne de l'Ouest" },
      { name: "description", content: "Demandez votre devis gratuit et sans engagement en Bretagne et Pays de la Loire. Vos coordonnées suffisent pour commencer ; photos et détails techniques facultatifs." },
      { property: "og:title", content: "Devis gratuit pour votre borne — Borne de l'Ouest" },
      { property: "og:description", content: "Décrivez votre installation de borne et transmettez les informations nécessaires à son étude." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Accueil",
              item: "https://irvetechnologie.fr/",
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Demande de raccordement",
              item: "https://irvetechnologie.fr/demande",
            },
          ],
        }),
      },
    ],
  })),
  component: Demande,
});

const MAX_CHEMINEMENT = 5;

function Demande() {
  const { formule, borne: borneId, puissance: pCalc, kva: kvaCalc, phase: phaseCalc, distance: distCalc, bien: bienCalc, nb: nbCalc, notes: notesCalc, profil: profilInitial, secteur: secteurInitial } = Route.useSearch();
  const borneChoisie = trouverBorne(borneId);
  const formuleInfo = formule ? FORMULES[formule as Formule] : null;
  const [kva, setKva] = useState(kvaCalc ?? "Je ne sais pas");
  const [puissanceBorne, setPuissanceBorne] = useState(
    pCalc ?? borneChoisie?.puissance ?? "À définir avec vous",
  );
  const alerte = alerteAbonnement(kva, puissanceBorne);
  const [typeDemande, setTypeDemande] = useState<TypeDemande>(
    formule ? "souscription" : "raccordement",
  );
  const [profil, setProfil] = useState<"particulier" | "professionnel">(
    profilInitial ?? (formule === "pro" || bienCalc === "Entreprise" || bienCalc?.startsWith("Parking") ? "professionnel" : "particulier"),
  );
  const [tableau, setTableau] = useState<string | null>(null);
  const [linky, setLinky] = useState<string | null>(null);
  const [borne, setBorne] = useState<string | null>(null);
  const [cheminement, setCheminement] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitDemandeFn = useServerFn(submitDemande);
  const uploadPhotoFn = useServerFn(uploadDemandePhoto);
  const mountedAt = useRef<number>(Date.now());
  const files = useRef<{
    tableau: File | null;
    linky: File | null;
    borne: File | null;
    cheminement: File[];
  }>({
    tableau: null,
    linky: null,
    borne: null,
    cheminement: [],
  });

  function setSingle(
    setter: (v: string | null) => void,
    current: string | null,
    slot: "tableau" | "linky" | "borne",
  ) {
    return (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (current) URL.revokeObjectURL(current);
      files.current[slot] = file;
      setter(URL.createObjectURL(file));
    };
  }

  function clearSingle(
    setter: (v: string | null) => void,
    current: string | null,
    slot: "tableau" | "linky" | "borne",
  ) {
    return () => {
      if (current) URL.revokeObjectURL(current);
      files.current[slot] = null;
      setter(null);
    };
  }

  function addCheminement(e: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (!picked.length) return;
    const remaining = MAX_CHEMINEMENT - cheminement.length;
    const kept = picked.slice(0, remaining);
    files.current.cheminement = [...files.current.cheminement, ...kept];
    setCheminement((c) => [...c, ...kept.map((f) => URL.createObjectURL(f))]);
    e.target.value = "";
  }

  function removeCheminement(i: number) {
    files.current.cheminement = files.current.cheminement.filter((_, idx) => idx !== i);
    setCheminement((c) => {
      URL.revokeObjectURL(c[i]);
      return c.filter((_, idx) => idx !== i);
    });
  }

  /** Compresse puis envoie chaque photo vers le stockage privé de l'entreprise. */
  async function uploadPhotos(demandeId: string) {
    const jobs: { kind: "tableau" | "linky" | "cheminement" | "borne"; file: File }[] = [];
    if (files.current.tableau) jobs.push({ kind: "tableau", file: files.current.tableau });
    if (files.current.linky) jobs.push({ kind: "linky", file: files.current.linky });
    if (files.current.borne) jobs.push({ kind: "borne", file: files.current.borne });
    for (const f of files.current.cheminement) jobs.push({ kind: "cheminement", file: f });
    if (!jobs.length) return;
    setUploading(true);
    for (const job of jobs) {
      try {
        const data_url = await compressImage(job.file);
        await uploadPhotoFn({ data: { demande_id: demandeId, kind: job.kind, data_url } });
      } catch (err) {
        console.error("upload photo", job.kind, err);
      }
    }
    setUploading(false);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const fd = new FormData(e.currentTarget);
      const get = (k: string) => (fd.get(k)?.toString() ?? "").trim();
      const distanceRaw = get("distance");
      const distance = distanceRaw ? Number(distanceRaw) : null;
      const nbRaw = get("nb_bornes");
      const nb = nbRaw ? Number(nbRaw) : null;
      const origine = lireOrigineLead();
      const res = await submitDemandeFn({
        data: {
          nom: get("nom"),
          email: get("email"),
          telephone: get("tel"),
          code_postal: get("cp"),
          type_bien: get("bien") || null,
          puissance: get("puissance") || null,
          type_installation: get("type") || null,
          abonnement_kva: get("abonnement_kva") || null,
          type_compteur: get("type_compteur") || null,
          phase: get("phase") || null,
          distance_m: Number.isFinite(distance as number) ? (distance as number) : null,
          notes:
            [
              borneChoisie
                ? `Borne souhaitée : ${borneChoisie.nom} (${borneChoisie.puissance} · ${borneChoisie.phase})`
                : null,
              get("notes") || null,
            ]
              .filter(Boolean)
              .join("\n") || null,
          formule: formule ?? null,
          type_demande: typeDemande,
          nb_bornes: nb && Number.isFinite(nb) && nb > 0 ? Math.round(nb) : null,
          profil_client: profil,
          secteur_pro: profil === "professionnel" ? get("secteur_pro") || null : null,
          lead_source: origine?.source ?? null,
          lead_campagne: origine?.campagne ?? null,
          page_origine: origine?.page ?? null,
          website: get("website") || null,
          elapsed_ms: Date.now() - mountedAt.current,
        },
      });
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      if (res?.id && res.id !== "honeypot" && res.id !== "timetrap") {
        suivreDemandeEnvoyee(profil, res.id);
        void uploadPhotos(res.id);
      }
    } catch (err) {
      console.error(err);
      setError("Votre demande n’a pas pu être envoyée. Vérifiez vos coordonnées et réessayez, ou appelez-nous au 07 68 08 43 67.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="public-premium min-h-screen bg-background text-foreground">
        <SiteNav />
        <section className="pt-40 pb-24">
          <div className="mx-auto max-w-2xl px-6 text-center">
            <div className="inline-flex items-center justify-center h-16 w-16 rounded-full hero-grad text-primary-foreground mb-8">
              <Check className="h-7 w-7" strokeWidth={2.5} />
            </div>
            <h1 className="text-4xl md:text-5xl font-medium tracking-tight">Demande reçue.</h1>
            <p className="mt-6 text-muted-foreground">
              L'équipe Borne de l'Ouest étudie votre dossier et revient vers vous sous 48h ouvrées.
            </p>
            <p className="mt-4 text-sm text-muted-foreground inline-flex items-center gap-2">
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" /> Transfert de vos photos en cours — ne fermez
                  pas cette page.
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 text-primary" /> Vous pouvez nous transmettre des photos lors de notre échange.
                </>
              )}
            </p>
          </div>
        </section>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="public-premium min-h-screen bg-background text-foreground">
      <SiteNav />

      <main className="pt-24 pb-16 sm:pt-28">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
          <header className="mx-auto mb-8 max-w-2xl text-center">
            <p className="text-sm font-medium text-primary">Borne de l’Ouest · Bretagne & Pays de la Loire</p>
            <h1 className="mt-3 text-3xl font-medium tracking-tight sm:text-4xl">
              {formuleInfo ? `Souscrire la formule ${formuleInfo.label}` : "Demandez votre devis gratuit"}
            </h1>
            <p className="mt-3 leading-relaxed text-muted-foreground">
              {formuleInfo ? `Préparons votre abonnement ${formuleInfo.label} (${formuleInfo.price}).` : "Votre projet, vos coordonnées : nous nous occupons des détails techniques avec vous."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Sans engagement</span>
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-primary" /> Qualifié IRVE P1 · P2 · P3</span>
            </div>
          </header>
          <form onSubmit={onSubmit} aria-label="Demande de devis" className="relative min-w-0 space-y-6 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8">
            {formule && <input type="hidden" name="formule" value={formule} />}
            <div aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden"><label>Ne pas remplir<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>
            {borneChoisie && <div className="rounded-xl border border-primary/20 bg-primary/5 p-4"><p className="text-sm font-medium">Borne sélectionnée : {borneChoisie.nom}</p><p className="mt-1 text-sm text-muted-foreground">Votre choix est conservé. Nous vérifierons ensemble les détails de la pose.</p></div>}
            <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
            <section aria-labelledby="projet-titre" className="min-w-0">
              <SectionHeading n="1" title="Votre projet" id="projet-titre" />
              <p className="mt-2 text-sm text-muted-foreground">Dites-nous simplement ce dont vous avez besoin.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {([["particulier", "Un particulier"], ["professionnel", "Un professionnel"]] as const).map(([v, l]) => <button key={v} type="button" onClick={() => setProfil(v)} aria-pressed={profil === v} className={`rounded-lg border px-3 py-3 text-sm font-medium ${profil === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>{l}</button>)}
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <SelectControlled label="Votre besoin" name="type_demande" options={TYPES_DEMANDE.map(t => t.label)} value={TYPES_DEMANDE.find(t => t.v === typeDemande)!.label} onChange={label => setTypeDemande(TYPES_DEMANDE.find(t => t.label === label)?.v ?? "raccordement")} />
                <Select label="Lieu du projet" name="bien" defaultValue={bienCalc === "Entreprise" || bienCalc?.startsWith("Parking") ? "Entreprise / parking" : bienCalc} options={["À préciser ensemble", "Maison individuelle", "Copropriété", "Entreprise / parking", "Concession auto"]} />
                {profil === "professionnel" && <><Select label="Votre activité" name="secteur_pro" defaultValue={secteurInitial} options={["À préciser ensemble", ...SECTEURS_PRO]} /><Field label="Nombre de bornes (si connu)" name="nb_bornes" type="number" defaultValue={nbCalc ? String(nbCalc) : formule === "pro" ? "2" : undefined} /></>}
              </div>
              {profil === "particulier" && <input type="hidden" name="nb_bornes" value={nbCalc ?? 1} />}
              <Textarea label="Quelques mots sur votre projet (facultatif)" name="notes" defaultValue={notesCalc} placeholder="Ex. : installer une borne dans mon garage, ou faire réparer ma borne actuelle…" />
            </section>
            <section aria-labelledby="coordonnees-titre" className="min-w-0 border-t border-border pt-6 lg:border-t-0 lg:border-l lg:pl-8 lg:pt-0">
              <SectionHeading n="2" title="Vos coordonnées" id="coordonnees-titre" />
              <p className="mt-2 text-sm text-muted-foreground">Les 4 champs marqués * sont nécessaires pour vous recontacter.</p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Nom et prénom" name="nom" required />
                <Field label="Téléphone" name="tel" type="tel" required />
                <Field label="Email" name="email" type="email" required />
                <Field label="Code postal" name="cp" required />
              </div>
            </section>
            </div>
            <div className="border-t border-border pt-6">
              <SectionHeading n="3" title="Un complément ?" id="complements-titre" />
              <p className="mt-2 text-sm text-muted-foreground">Tout est facultatif ici. Vous pouvez envoyer votre demande sans photo ni détail technique.</p>
            </div>
            <div className="grid items-start gap-3 sm:grid-cols-2">
            <details className="rounded-xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">Détails techniques (facultatif)</summary>
              <p className="mt-3 text-sm text-muted-foreground">Vous pouvez laisser « Je ne sais pas ». Nous vérifions ces informations avec vous.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <SelectControlled label="Abonnement souscrit (kVA)" name="abonnement_kva" options={["Je ne sais pas", ...ABONNEMENTS_KVA.filter(v => v !== "Je ne sais pas")]} value={kva} onChange={setKva} />
                <Select label="Type de compteur" name="type_compteur" options={["Je ne sais pas", "Linky", "Ancien compteur"]} />
                <Select label="Alimentation" name="phase" options={["Je ne sais pas", "Monophasé", "Triphasé"]} defaultValue={phaseCalc ?? borneChoisie?.phase} />
                <SelectControlled label="Puissance de borne souhaitée" name="puissance" options={PUISSANCES_BORNE} value={puissanceBorne} onChange={setPuissanceBorne} />
                <Select label="Type d'installation" name="type" options={["À déterminer", "Intérieure (garage)", "Extérieure (façade)", "Sur poteau / borne"]} />
                <Field label="Distance tableau → borne (m, si connue)" name="distance" type="number" defaultValue={distCalc ? String(distCalc) : undefined} />
              </div>
              {alerte && <p className="mt-4 rounded-lg bg-primary/5 p-3 text-sm text-muted-foreground">{alerte}</p>}
            </details>
            <details className="rounded-xl border border-border p-4">
              <summary className="cursor-pointer text-sm font-medium">Ajouter des photos (facultatif)</summary>
              <p className="mt-3 text-sm text-muted-foreground">Si vous les avez déjà, joignez-les ici. Sinon, envoyez simplement votre demande : nous vous guiderons ensuite.</p>
            <div className="grid md:grid-cols-2 gap-4 mt-8">
              <SinglePhoto
                label="Tableau électrique"
                hint="Photo nette du tableau ouvert avec les disjoncteurs visibles."
                icon={PanelTop}
                value={tableau}
                onChange={setSingle(setTableau, tableau, "tableau")}
                onClear={clearSingle(setTableau, tableau, "tableau")}
              />
              <SinglePhoto
                label="Compteur Linky"
                hint="Photo de l'écran du compteur Linky, avec le numéro lisible."
                icon={Gauge}
                value={linky}
                onChange={setSingle(setLinky, linky, "linky")}
                onClear={clearSingle(setLinky, linky, "linky")}
              />
              <SinglePhoto
                label="Emplacement de la borne"
                hint="Mur ou poteau où la borne sera installée, avec recul si possible."
                icon={Zap}
                value={borne}
                onChange={setSingle(setBorne, borne, "borne")}
                onClear={clearSingle(setBorne, borne, "borne")}
              />
            </div>

            <div className="mt-4">
              <CheminementGallery
                photos={cheminement}
                onAdd={addCheminement}
                onRemove={removeCheminement}
                max={MAX_CHEMINEMENT}
              />
            </div>
            </details>
            </div>
            <div className="border-t border-border pt-6 sm:mx-auto sm:max-w-md">
            {error && <p className="rounded-lg bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</p>}
            <button type="submit" disabled={submitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-4 font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-60">{submitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Envoi…</> : <>Envoyer ma demande <ArrowRight className="h-4 w-4" /></>}</button>
            <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">Vos coordonnées servent à vous recontacter pour ce projet. <Link to="/confidentialite" className="underline">Confidentialité</Link></p>
            </div>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">Vous préférez en parler ? <a href="tel:+33768084367" className="font-medium text-primary">07 68 08 43 67</a></p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({ n, title, id }: { n: string; title: string; id: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-medium text-primary" aria-hidden="true">{n}</span>
      <h2 id={id} className="text-lg font-medium tracking-tight sm:text-xl">{title}</h2>
    </div>
  );
}

function Field({ label, name, type = "text", required, defaultValue }: { label: string; name: string; type?: string; required?: boolean; defaultValue?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}{required && <span className="text-primary"> *</span>}</span>
      <input name={name} type={type} required={required} defaultValue={defaultValue} autoComplete={name === "nom" ? "name" : name === "tel" ? "tel" : name === "cp" ? "postal-code" : name === "email" ? "email" : undefined} inputMode={name === "cp" ? "numeric" : undefined} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-base outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20 transition" />
    </label>
  );
}

function Select({ label, name, options, defaultValue }: { label: string; name: string; options: string[]; defaultValue?: string }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <select name={name} aria-label={label} defaultValue={defaultValue} className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-base outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20 transition">
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

function SelectControlled({
  label, name, options, value, onChange,
}: { label: string; name: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <select
        name={name}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-3 text-base outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20 transition"
      >
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

function Textarea({ label, name, placeholder, defaultValue }: { label: string; name: string; placeholder?: string; defaultValue?: string }) {
  return (
    <label className="block mt-4">
      <span className="text-sm font-medium">{label}</span>
      <textarea name={name} rows={3} defaultValue={defaultValue} placeholder={placeholder} maxLength={1500} className="mt-2 w-full bg-input border border-border rounded-sm px-4 py-3 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition resize-none" />
    </label>
  );
}

function SinglePhoto({
  label, hint, icon: Icon, value, onChange, onClear,
}: {
  label: string;
  hint: string;
  icon: typeof PanelTop;
  value: string | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="relative border border-border rounded-sm bg-card overflow-hidden">
      <div className="aspect-[4/3] relative bg-secondary/40">
        {value ? (
          <>
            <img src={value} alt={label} className="absolute inset-0 w-full h-full object-cover" />
            <button type="button" onClick={onClear} className="absolute top-2 right-2 bg-background/80 border border-border p-1.5 rounded-sm hover:bg-destructive hover:text-destructive-foreground transition" aria-label="Retirer la photo">
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-2 left-2 text-mono text-primary bg-background/80 px-2 py-1 rounded-sm flex items-center gap-1.5">
              <Check className="h-3 w-3" /> Ajoutée
            </div>
          </>
        ) : (
          <button type="button" onClick={() => ref.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-primary hover:bg-primary/5 transition">
            <Icon className="h-8 w-8" strokeWidth={1.25} />
            <span className="text-mono">Ajouter</span>
            <span className="flex items-center gap-2 text-mono opacity-60">
              <Camera className="h-3 w-3" /> ou <Upload className="h-3 w-3" />
            </span>
          </button>
        )}
        <input ref={ref} type="file" accept="image/*" capture="environment" onChange={onChange} className="hidden" />
      </div>
      <div className="p-4 border-t border-border">
        <div className="flex items-center justify-between">
          <div className="font-medium">{label}</div>
          {!value && (
            <button type="button" onClick={() => ref.current?.click()} className="text-mono text-primary hover:underline">Parcourir</button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{hint}</p>
      </div>
    </div>
  );
}

function CheminementGallery({
  photos, onAdd, onRemove, max,
}: {
  photos: string[];
  onAdd: (e: ChangeEvent<HTMLInputElement>) => void;
  onRemove: (i: number) => void;
  max: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(0);
  const safeActive = photos.length ? Math.min(active, photos.length - 1) : 0;
  const canAdd = photos.length < max;

  return (
    <div className="border border-border rounded-sm bg-card overflow-hidden">
      <div className="aspect-[16/10] relative bg-secondary/40">
        {photos.length === 0 ? (
          <button type="button" onClick={() => ref.current?.click()} className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground hover:text-primary hover:bg-primary/5 transition">
            <CableCar className="h-10 w-10" strokeWidth={1.25} />
            <span className="text-mono">Ajouter les photos du cheminement</span>
            <span className="flex items-center gap-2 text-mono opacity-60">
              <Camera className="h-3 w-3" /> ou <Upload className="h-3 w-3" /> · 2 à {max} photos
            </span>
          </button>
        ) : (
          <>
            <img src={photos[safeActive]} alt={`Cheminement ${safeActive + 1}`} className="absolute inset-0 w-full h-full object-cover" />

            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => setActive((i) => (i - 1 + photos.length) % photos.length)} className="absolute left-3 top-1/2 -translate-y-1/2 bg-background/80 border border-border p-2 rounded-sm hover:border-primary hover:text-primary transition" aria-label="Précédente">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => setActive((i) => (i + 1) % photos.length)} className="absolute right-3 top-1/2 -translate-y-1/2 bg-background/80 border border-border p-2 rounded-sm hover:border-primary hover:text-primary transition" aria-label="Suivante">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}

            <button type="button" onClick={() => onRemove(safeActive)} className="absolute top-3 right-3 bg-background/80 border border-border p-1.5 rounded-sm hover:bg-destructive hover:text-destructive-foreground transition" aria-label="Retirer cette photo">
              <X className="h-4 w-4" />
            </button>

            <div className="absolute bottom-3 left-3 text-mono text-primary bg-background/80 px-2 py-1 rounded-sm">
              {safeActive + 1} / {photos.length}
            </div>
          </>
        )}
        <input ref={ref} type="file" accept="image/*" capture="environment" multiple onChange={onAdd} className="hidden" />
      </div>

      <div className="p-4 border-t border-border">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="font-medium">Cheminement du câble</div>
            <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
              De 2 à {max} photos : trajet tableau → borne (mur, plafond, sol, traversées, extérieur).
            </p>
          </div>
          <button
            type="button"
            disabled={!canAdd}
            onClick={() => ref.current?.click()}
            className="hero-grad text-primary-foreground text-mono px-3 py-2 rounded-sm inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition"
          >
            <Plus className="h-3.5 w-3.5" /> Ajouter
          </button>
        </div>

        {photos.length > 0 && (
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {photos.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setActive(i)}
                aria-label={`Voir la photo ${i + 1}`}
                className={`relative shrink-0 h-16 w-20 rounded-sm overflow-hidden border-2 transition ${i === safeActive ? "border-primary" : "border-border hover:border-muted-foreground"}`}
              >
                <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
              </button>
            ))}
            {canAdd && (
              <button
                type="button"
                onClick={() => ref.current?.click()}
                className="shrink-0 h-16 w-20 rounded-sm border-2 border-dashed border-border hover:border-primary hover:text-primary text-muted-foreground flex items-center justify-center transition"
                aria-label="Ajouter une photo"
              >
                <Plus className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
