import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Camera, Check, Circle, Cable, Download, FileCheck2, Loader2, Trash2, WifiOff, Wrench, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/image-compress";
import PhotoLightbox from "@/components/PhotoLightbox";
import PhotoCommentaire from "@/components/PhotoCommentaire";
import PreAttachementRetour from "@/components/PreAttachementRetour";
import { photosParEtape } from "@/lib/photos-etapes";
import { photoPvObligatoire } from "@/lib/photo-pv";
import { nomFichierPhoto, telechargerPhoto } from "@/lib/telecharger-photo";
import { normaliserArticlesRetour, type MaintenanceType, type PreAttachementArticle } from "@/lib/pre-attachement";
import {
  RETOUR_CATEGORIES_LABELS,
  categoriesRetourObligatoires,
  categoriesRetourOptionnelles,
  enregistrerRetourTravaux,
  listPhotosChantier,
  metrageInclusDefaut,
  pvSigneChantier,
  supprimerPhotoChantier,
  uploadPhotoChantier,
} from "@/lib/planning.functions";
import { ajouterFile, retirerFile, useFileAttente } from "@/lib/offline-photos";
import { Button } from "@/components/ui/button";

export type RetourTravauxRdv = {
  id: string;
  client_nom: string;
  adresse?: string | null;
  cp_ville?: string | null;
  metrage_inclus_m?: number | string | null;
  metrage_reel_m?: number | string | null;
  retour_observations?: string | null;
  retour_delestage?: boolean | null;
  retour_repartiteur?: boolean | null;
  type_pose?: string | null;
  type?: string | null;
  puissance_borne?: string | null;
  maintenance_type?: string | null;
  retour_articles?: unknown;
  partenaire?: string | null;
  reseau_client?: string | null;
};


export default function RetourTravauxSheet({
  rdv,
  onClose,
  photosSeulement = false,
  onCloture,
}: {
  rdv: RetourTravauxRdv;
  onClose: () => void;
  photosSeulement?: boolean;
  onCloture?: (rdvId: string) => void;
}) {
  const qc = useQueryClient();
  const listFn = useServerFn(listPhotosChantier);
  const uploadFn = useServerFn(uploadPhotoChantier);
  const deleteFn = useServerFn(supprimerPhotoChantier);
  const saveFn = useServerFn(enregistrerRetourTravaux);

  const [inclus] = useState(String(metrageInclusDefaut(rdv.partenaire)));
  const [reel, setReel] = useState(
    rdv.metrage_reel_m == null ? "" : String(rdv.metrage_reel_m),
  );
  const [observations, setObservations] = useState(rdv.retour_observations ?? "");
  const [delestage, setDelestage] = useState(Boolean(rdv.retour_delestage));
  const [repartiteur, setRepartiteur] = useState(Boolean(rdv.retour_repartiteur));
  const ensio = /ensio|nco/i.test(rdv.partenaire ?? "");
  const [maintenanceType, setMaintenanceType] = useState<MaintenanceType | null>(
    (rdv.maintenance_type as MaintenanceType | null) ?? null,
  );
  const [articlesRetour, setArticlesRetour] = useState<PreAttachementArticle[]>(() =>
    normaliserArticlesRetour(rdv.retour_articles),
  );
  const [mettreEnAttente, setMettreEnAttente] = useState(false);
  const [attenteMotif, setAttenteMotif] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);
  const [telechargementId, setTelechargementId] = useState<string | null>(null);
  const maintenance = rdv.type === "maintenance";
  const [cablePose, setCablePose] = useState(maintenance && Number(rdv.metrage_reel_m ?? 0) > 0);
  const optionnelles = categoriesRetourOptionnelles(rdv.type, rdv.partenaire, rdv.reseau_client);

  // Hors-ligne : photos et enregistrements gardés sur le téléphone,
  // envoi automatique dès le retour du réseau.
  const { items: fileAttente, enLigne } = useFileAttente(rdv.id);
  const nbFileAvant = useRef(0);
  useEffect(() => {
    if (fileAttente.length < nbFileAvant.current) {
      void qc.invalidateQueries({ queryKey: ["photos-chantier", rdv.id] });
      void qc.invalidateQueries({ queryKey: ["rendezvous"] });
    }
    nbFileAvant.current = fileAttente.length;
  }, [fileAttente.length, qc, rdv.id]);

  const pvSigneFn = useServerFn(pvSigneChantier);
  const pvSigne = useQuery({
    queryKey: ["pv-signe-chantier", rdv.id],
    queryFn: () => pvSigneFn({ data: { id: rdv.id } }),
  });

  const photos = useQuery({
    queryKey: ["photos-chantier", rdv.id],
    queryFn: () => listFn({ data: { rendezvous_id: rdv.id } }),
    // Évite le clignotement au retour de l'appareil photo : pas de rechargement
    // automatique, et l'ancienne liste reste affichée pendant la mise à jour.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    placeholderData: (prev) => prev,
  });

  // Garde la même adresse d'image par photo pour ne pas la recharger à chaque mise à jour.
  const urlsStables = useRef(new Map<string, string>());
  const liste = (photos.data ?? []).map((p) => {
    const connue = urlsStables.current.get(p.id);
    if (connue) return { ...p, url: connue };
    if (p.url) urlsStables.current.set(p.id, p.url);
    return p;
  });
  const parCategorie = (cat: string) => liste.filter((p) => p.categorie === cat);
  const [visionneuse, setVisionneuse] = useState<number | null>(null);
  const photosVisionneuse = liste
    .filter((p) => p.url)
    .map((p, idx) => {
      const libelle = RETOUR_CATEGORIES_LABELS[p.categorie] ?? p.categorie;
      return {
        id: p.id,
        url: p.url ?? "",
        libelle,
        nomFichier: nomFichierPhoto(rdv.client_nom, libelle, idx + 1),
      };
    });

  async function telechargerUnePhoto(id: string, url: string, libelle: string, numero: number) {
    setTelechargementId(id);
    try {
      await telechargerPhoto(url, nomFichierPhoto(rdv.client_nom, libelle, numero));
    } catch {
      toast.error("Téléchargement impossible pour le moment.");
    } finally {
      setTelechargementId(null);
    }
  }

  const supplement = Math.max(
    0,
    (Number(reel.replace(",", ".")) || 0) - (Number(inclus.replace(",", ".")) || 0),
  );

  async function envoyer(cat: string, files: FileList | null) {
    if (!files?.length) return;
    setEnCours(cat);
    let ok = 0;
    for (const file of Array.from(files).slice(0, 6)) {
      try {
        const data_url = await compressImage(file);
        if (!enLigne) {
          // Pas de réseau : la photo attend sur le téléphone, envoi automatique plus tard.
          await ajouterFile({
            rdv_id: rdv.id,
            type: "photo",
            label: RETOUR_CATEGORIES_LABELS[cat] ?? cat,
            payload: { rendezvous_id: rdv.id, categorie: cat, data_url },
          });
        } else {
          await uploadFn({
            data: { rendezvous_id: rdv.id, categorie: cat, data_url },
          });
        }
        ok++;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Envoi de la photo impossible.");
      }
    }
    setEnCours(null);
    if (ok) {
      toast.success(
        enLigne
          ? `${ok} photo${ok > 1 ? "s" : ""} enregistrée${ok > 1 ? "s" : ""}.`
          : `Pas de réseau : ${ok} photo${ok > 1 ? "s" : ""} gardée${ok > 1 ? "s" : ""} sur le téléphone, envoi dès le retour du réseau.`,
      );
      if (enLigne) {
        await qc.invalidateQueries({ queryKey: ["photos-chantier", rdv.id] });
      }
    }
  }

  const supprimer = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["photos-chantier", rdv.id] }),
    onError: () => toast.error("Suppression impossible."),
  });

  const enregistrer = useMutation({
    mutationFn: async () => {
      if (maintenance && cablePose && !(Number(reel.replace(",", ".")) > 0)) {
        throw new Error("Indiquez le métrage de câble tiré ou remplacé.");
      }
      if (maintenance && cablePose && !observations.trim()) {
        throw new Error("Ajoutez un commentaire sur les travaux de câble réalisés.");
      }
      const payload = {
        id: rdv.id,
        metrage_inclus_m: maintenance ? 0 : inclus,
        metrage_reel_m: maintenance && !cablePose ? 0 : reel,
        retour_observations: observations,
        retour_delestage: delestage,
        ...(ensio ? { retour_repartiteur: repartiteur } : {}),
        maintenance_type: maintenance ? maintenanceType : null,
        retour_articles: articlesRetour,
        mettre_en_attente: mettreEnAttente,
        attente_motif: mettreEnAttente ? attenteMotif || observations : null,
      };
      if (!enLigne) {
        // Pas de réseau : l'enregistrement attend sur le téléphone, envoi automatique plus tard.
        await ajouterFile({
          rdv_id: rdv.id,
          type: "retour",
          label: "Retour de travaux",
          payload,
        });
        return;
      }
      return saveFn({ data: payload });
    },
    onSuccess: async () => {
      if (enLigne) {
        toast.success("Retour de travaux enregistré.");
      } else {
        toast.success("Enregistré sur le téléphone — il partira dès le retour du réseau.");
      }
      await qc.invalidateQueries({ queryKey: ["rendezvous"] });
      onClose();
      if (!mettreEnAttente && !photosSeulement && onCloture) {
        onCloture(rdv.id);
      }
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Enregistrement impossible."),
  });

  const obligatoires = new Set<string>(categoriesRetourObligatoires(rdv.type, rdv.partenaire, rdv.reseau_client));
  if (pvSigne.data?.signe) obligatoires.delete("pv_signe");
  const pvManquant = !pvSigne.data?.signe && photoPvObligatoire(rdv.partenaire, rdv.reseau_client) && !liste.some((p) => p.categorie === "pv_signe");
  const etapes = photosParEtape([...obligatoires, ...optionnelles, ...liste.map((p) => p.categorie)]);

  function ligne(cat: string) {
    const items = parCategorie(cat);
    const enAttente = fileAttente.filter(
      (i) => i.type === "photo" && (i.payload as { categorie?: string }).categorie === cat,
    );
    return (
      <div key={cat} className="rounded-lg border border-[var(--photo-tone)] bg-[var(--photo-soft)] p-3">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-semibold">
            {RETOUR_CATEGORIES_LABELS[cat] ?? cat}
            <span className="mt-1 block text-xs font-normal text-muted-foreground">
              {obligatoires.has(cat) ? "Obligatoire" : "Facultative"}
            </span>
          </p>
          {items.length > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              <Check className="h-3.5 w-3.5" /> {items.length}
            </span>
          )}
        </div>

        {items.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {items.map((p, idx) => (
              <div key={p.id} className="relative w-44 max-w-full">
                {p.url ? (
                  <button
                    type="button"
                    onClick={() => setVisionneuse(photosVisionneuse.findIndex((x) => x.id === p.id))}
                    aria-label="Voir la photo en grand"
                  >
                    <img
                      src={p.url}
                      alt={RETOUR_CATEGORIES_LABELS[cat] ?? "Photo de chantier"}
                      className="h-28 w-44 max-w-full cursor-pointer rounded-md object-cover"
                      decoding="async"
                    />
                  </button>
                ) : (
                  <div className="h-20 w-20 rounded-md bg-secondary" />
                )}
                {p.url && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={telechargementId === p.id}
                    onClick={() =>
                      void telechargerUnePhoto(
                        p.id,
                        p.url!,
                        RETOUR_CATEGORIES_LABELS[cat] ?? cat,
                        idx + 1,
                      )
                    }
                    className="mt-1.5 h-8 w-full gap-1.5 text-xs font-semibold"
                    aria-label={`Télécharger la photo ${RETOUR_CATEGORIES_LABELS[cat] ?? cat}`}
                  >
                    {telechargementId === p.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Télécharger
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  disabled={supprimer.isPending || !enLigne}
                  onClick={() => {
                    if (window.confirm(`Supprimer cette photo du dossier de ${rdv.client_nom} ? Cette action est définitive.`)) supprimer.mutate(p.id);
                  }}
                  className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-destructive text-destructive-foreground"
                  aria-label="Supprimer la photo"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
                <PhotoCommentaire id={p.id} rdvId={rdv.id} legende={p.legende} enLigne={enLigne} />
              </div>
            ))}
          </div>
        )}

        {enAttente.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {enAttente.map((i) => (
              <div key={i.id} className="relative">
                <img
                  src={String((i.payload as { data_url?: string }).data_url ?? "")}
                  alt="Photo en attente d'envoi"
                  className="h-20 w-20 rounded-md object-cover opacity-75"
                  decoding="async"
                />
                <span className="absolute inset-x-0 bottom-0 rounded-b-md bg-amber-400 px-1 text-center text-[9px] font-bold leading-4 text-slate-900">
                  En attente
                </span>
                <button
                  type="button"
                  onClick={() => { if (window.confirm("Supprimer cette photo en attente d’envoi ?")) void retirerFile(i.id); }}
                  className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-destructive text-destructive-foreground"
                  aria-label="Annuler la photo en attente"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {enCours === cat ? (
          <div className="mt-2 flex min-h-11 items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-semibold">
            <Loader2 className="h-4 w-4 animate-spin" /> Envoi…
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary bg-primary/10 text-sm font-semibold">
              <Camera className="h-4 w-4" /> Prendre photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                disabled={enCours !== null}
                onChange={(e) => {
                  void envoyer(cat, e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm font-semibold">
              Galerie
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={enCours !== null}
                onChange={(e) => {
                  void envoyer(cat, e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center">
      <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-card p-4 md:max-w-2xl md:rounded-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{photosSeulement ? "Corriger les photos du chantier" : "Retour de travaux"}</h2>
            <p className="text-xs text-muted-foreground">
              {rdv.client_nom}
              {rdv.adresse ? ` · ${rdv.adresse}` : ""}
            </p>
            <p className="mt-1 text-xs font-bold text-primary">
              Photos enregistrées : {liste.length}
              {fileAttente.filter((i) => i.type === "photo").length > 0
                ? ` · ${fileAttente.filter((i) => i.type === "photo").length} en attente d'envoi`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-lg border border-border"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!enLigne && (
          <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/50 bg-amber-500/10 p-3">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Pas de réseau : les photos et l'enregistrement sont gardés sur le
              téléphone et partiront tout seuls dès le retour du réseau.
            </p>
          </div>
        )}

        {photosSeulement && <p role="status" className="mb-3 border-l-2 border-primary pl-3 text-sm text-muted-foreground">Chantier terminé — validation conservée. Les emails et documents déjà reçus ne sont pas remplacés ; aucun nouvel email ne sera envoyé automatiquement.</p>}

        {!photosSeulement && <div className="mb-3 rounded-lg border border-primary/30 bg-primary/10 p-3">
          <p className="flex items-center gap-2 text-sm font-bold">
            {maintenance ? <Wrench className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            {maintenance ? "Ordre d’intervention · Maintenance" : "Ordre d’intervention · Installation"}
          </p>
          <ol className="mt-2 grid gap-1.5 text-xs text-muted-foreground sm:grid-cols-2">
            {(maintenance
              ? ["Contrôle de la borne", "Diagnostic / maintenance", "Essai", "Remise en service"]
              : ["1. Vérification de la terre", "2. Avant travaux", "3. Installation de la borne", "4. Raccordement au tableau électrique", "5. Mise en service", "6. PV de réception (si concerné)", "7. Cheminement du câble et traversée de gaine", "8. État des lieux avant départ"]
            ).map((etape) => (
              <li key={etape} className="flex items-center gap-2"><Circle className="h-2.5 w-2.5 shrink-0 fill-primary text-primary" /> {etape}</li>
            ))}
          </ol>
        </div>}

        <div className="grid gap-5">
          {pvSigne.data?.signe && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">
              <span className="flex items-center gap-2 font-semibold text-foreground">
                <FileCheck2 className="h-4 w-4 shrink-0 text-primary" /> PV signé — enregistré dans ce dossier, signatures conservées
              </span>
              <Link
                to={pvSigne.data.source === "total" ? "/chantier-cri-total/$rdvId" : "/chantier-rapport/$rdvId"}
                params={{ rdvId: rdv.id }}
                className="text-xs font-semibold text-primary underline"
              >
                Voir le PV
              </Link>
            </div>
          )}
          {pvManquant && <p role="status" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold text-foreground">{photosSeulement ? "Photo du PV manquante dans ce dossier ENSIO." : "Photo du PV obligatoire avant de terminer ce chantier ENSIO."}</p>}
          {etapes.map((etape) => (
            <section key={etape.id} className={etape.couleur} aria-label={etape.nom}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-bold">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--photo-tone)] text-[var(--photo-ink)]">{etape.numero}</span>
                {etape.nom}
              </h3>
              <div className="grid gap-2">{etape.categories.map((cat) => ligne(cat))}</div>
            </section>
          ))}
        </div>

        {!photosSeulement && <div className="mt-4 rounded-lg border border-border p-3">
          {maintenance && (
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                checked={cablePose}
                onChange={(e) => {
                  setCablePose(e.target.checked);
                  if (!e.target.checked) setReel("");
                }}
                className="h-5 w-5"
              />
              <Cable className="h-4 w-4 shrink-0" />
              Câble tiré ou remplacé pendant la maintenance
            </label>
          )}
          {(!maintenance || cablePose) && <>
          <p className={`${maintenance ? "mt-3" : ""} text-sm font-bold`}>Métrage de câble</p>
          <div className={`mt-2 grid gap-3 grid-cols-1`}>
            <label className="text-xs text-muted-foreground">
              Métrage réel posé (m){!maintenance ? " · forfait 15 m inclus" : ""}
              <input
                type="number"
                inputMode="decimal"
                min={0}
                value={reel}
                onChange={(e) => setReel(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base"
              />
            </label>
          </div>
          <p className="mt-2 text-sm font-semibold">
            {reel
              ? supplement > 0
                ? `${reel} m posés, soit ${supplement} m en plus à facturer.`
                : `${reel} m posés, aucun dépassement.`
              : "Saisissez le métrage posé sur place."}
          </p>
          </>}

          <label className="mt-3 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={delestage}
              onChange={(e) => setDelestage(e.target.checked)}
              className="h-5 w-5"
            />
            Délestage mis en place
          </label>

          {ensio && (
            <div className="mt-3 rounded-lg border border-primary/40 bg-primary/5 p-3">
              <p className="text-xs font-bold uppercase text-primary">Pour l’attachement ENSIO</p>
              <label className="mt-2 flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={repartiteur} onChange={(e) => setRepartiteur(e.target.checked)} className="h-5 w-5" />
                Répartiteur / tableau secondaire installé (ligne 2.1 — 65 €)
              </label>
              <p className="mt-1 text-xs text-muted-foreground">
                {Number(reel.replace(",", ".")) > 15 ? `Câble en plus : ${Math.round((Number(reel.replace(",", ".")) - 15) * 100) / 100} m au-delà des 15 m, ajouté automatiquement à l’attachement.` : "Métrage supplémentaire : saisissez le métrage réel ci-dessus, tout ce qui dépasse 15 m est ajouté automatiquement."}
              </p>
            </div>
          )}

          <label className="mt-3 block text-xs text-muted-foreground">
            {maintenance && cablePose ? "Commentaire sur le câble (obligatoire)" : "Observations de fin d’intervention"}
            <textarea
              rows={3}
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background p-2 text-sm"
              placeholder={maintenance ? (cablePose ? "Précisez le câble tiré ou remplacé, le cheminement et la raison…" : "Diagnostic, intervention réalisée, pièces remplacées…") : "Essais conformes, protections posées, réserves…"}
            />
          </label>

          <PreAttachementRetour
            maintenance={maintenance}
            puissanceBorne={rdv.puissance_borne}
            partenaire={rdv.partenaire}
            maintenanceType={maintenanceType}
            onMaintenanceTypeChange={setMaintenanceType}
            articles={articlesRetour}
            onArticlesChange={setArticlesRetour}
          />

          <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
              <input
                type="checkbox"
                checked={mettreEnAttente}
                onChange={(e) => setMettreEnAttente(e.target.checked)}
                className="h-5 w-5"
              />
              Travaux partiellement réalisés — arrêter le temps
            </label>
            {mettreEnAttente && (
              <input
                type="text"
                value={attenteMotif}
                onChange={(e) => setAttenteMotif(e.target.value)}
                placeholder="Motif (ex. matériel non adapté, tore manquant, accès impossible…)"
                className="mt-2 min-h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
              />
            )}
          </div>
        </div>}

        <div className="sticky bottom-0 mt-4 grid gap-2 bg-card pt-2">
          <Button
            type="button"
            onClick={() => photosSeulement ? onClose() : enregistrer.mutate()}
            disabled={enregistrer.isPending || enCours !== null || supprimer.isPending}
            className="min-h-12 rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {photosSeulement ? "Terminer les corrections" : enregistrer.isPending ? "Enregistrement…" : "Enregistrer le retour de travaux"}
          </Button>
        </div>
      </div>

      {visionneuse != null && photosVisionneuse.length > 0 && (
        <PhotoLightbox
          photos={photosVisionneuse}
          index={Math.max(0, Math.min(visionneuse, photosVisionneuse.length - 1))}
          onIndexChange={setVisionneuse}
          onClose={() => setVisionneuse(null)}
        />
      )}
    </div>
  );
}
