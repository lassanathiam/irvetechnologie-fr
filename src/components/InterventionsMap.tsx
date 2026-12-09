import { useEffect, useRef, useState } from "react";
import { CalendarClock, LocateFixed, Users } from "lucide-react";
import { TECHNICIENS } from "@/lib/geo";
import { Button } from "@/components/ui/button";
import { couleurTechnicien } from "@/lib/couleurs-techniciens";
import { traceForme, type FormeCarte } from "@/lib/reperes-carte";
import { milieuTrace } from "@/lib/ordre-chantiers";
import { messageErreurLocalisation } from '@/lib/suivi-position';

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  sub?: string | null;
  statut?: string | null;
  date?: string | null;
  /** Ex. "54 km · 48 min" — trajet routier depuis la base. */
  trajet?: string | null;
  /** Couleur du partenaire / donneur d'ordre (repère visuel sur la carte). */
  couleur?: string | null;
  /** Forme du repère = donneur d'ordre ; la couleur porte alors l'avancement. */
  forme?: FormeCarte | null;
  /** Chantier signalé problématique / non conforme : point rouge vif. */
  probleme?: boolean | null;
  /** Intervenant affecté. */
  technicien?: string | null;
  /** Chantier triphasé : étiquette jaune « TRI » sur le repère. */
  triphase?: boolean | null;
};

export type MapTechnicien = {
  id: string;
  nom: string;
  base_adresse?: string | null;
  base_lat?: number | null;
  base_lng?: number | null;
};

/** Icône SVG d'un technicien avec casque de chantier jaune et gilet haute visibilité. */
function technicienIconHtml(nom: string, gris = false) {
  const brut = nom.trim();
  const lower = brut.toLowerCase();
  const estLassana = lower.includes("lassana");
  const estAltaj = lower.includes("altaj");
  const court = escapeHtml(brut.split(/\s+/)[0] || brut);
  const bord = gris ? "#64748b" : couleurTechnicien(nom);
  const fond = gris ? "#1e293b" : estLassana ? "#0f172a" : estAltaj ? "#0c4a6e" : "#1e293b";
  const casque = gris ? "#cbd5e1" : estLassana ? "#facc15" : estAltaj ? "#38bdf8" : "#f8fafc";
  const visiere = gris ? "#94a3b8" : estLassana ? "#eab308" : estAltaj ? "#0284c7" : "#cbd5e1";
  const gilet = bord;
  const prefixe = estLassana || estAltaj ? "★ " : "";
  return `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-85%);pointer-events:auto;">
    <span data-testid="icone-technicien" data-technicien="${escapeHtml(nom)}" data-couleur="${bord}" style="display:grid;place-items:center;width:38px;height:38px;border-radius:9999px;background:${fond};border:3px solid ${bord};box-shadow:0 3px 10px rgba(15,23,42,.5);">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M6 10a6 6 0 0 1 12 0v1H6v-1Z" fill="${casque}"/>
        <rect x="4.5" y="10" width="15" height="2" rx="1" fill="${visiere}"/>
        <circle cx="12" cy="12.5" r="2.6" fill="#fed7aa"/>
        <path d="M6.5 21v-2.2c0-2.1 2.2-3.6 5.5-3.6s5.5 1.5 5.5 3.6V21h-11Z" fill="${gilet}"/>
        <path d="M9.5 15.4V21M14.5 15.4V21M7 18.5h10" stroke="#ffffff" stroke-width="1.4"/>
      </svg>
    </span>
    <span style="margin-top:2px;padding:1px 7px;border-radius:999px;background:${fond};color:#fff;border:1.5px solid ${bord};font:800 10px/1.2 system-ui;white-space:nowrap;box-shadow:0 2px 5px rgba(0,0,0,.35);">${prefixe}${court}</span>
  </div>`;
}

/** Bases de départ : une par intervenant (domicile de chacun). */
const BASES = TECHNICIENS.map((t) => ({
  lat: t.lat,
  lng: t.lng,
  label: `${t.nom.split(" ")[0]} · ${t.label}`,
}));

/** Couleurs de statut : bleu = programmé, orange = en pause, vert = réalisé / validé. */
export const STATUT_COLORS: Record<string, string> = {
  planifie: "#2563eb",
  confirme: "#0284c7",
  en_cours: "#7c3aed",
  en_pause: "#f59e0b",
  termine: "#0d9488",
  realise: "#16a34a",
  annule: "#94a3b8",
};

/** Rouge vif pour les chantiers signalés problématiques / non conformes. */
export const COULEUR_PROBLEME = "#dc2626";

/**
 * Vraie carte (OpenStreetMap / Leaflet) avec marqueurs cliquables et
 * itinéraires routiers réels lorsque le tracé est fourni.
 * Leaflet est chargé dynamiquement : aucune exécution côté serveur.
 */
export function InterventionsMap({
  markers,
  activeId,
  onSelect,
  height = 420,
  routeCoords,
  routeEstime = false,
  routeLabel,
  tourneeCoords,
  scrollWheelZoom = false,
  selectionMode = false,
  selectedIds = [],
  onToggleSelect,
  lienCoords,
  troncons,
  visible = true,
  bases: basesProp,
  onAssign,
  techniciens,
  onAssignTechnicien,
  positionLive,
  affectationsVisibles = false,
  couleursTechniciens = false,
  presentationBornes = false,
}: {
  /** Affichage repliable de l'affectation explicite transmise par la page. */
  affectationsVisibles?: boolean;
  /** Couleur de l’intervenant conservée même en sélection et en alerte. */
  couleursTechniciens?: boolean;
  /** Planning de gestion seulement : bornes vertes par affectation, alertes par bordure. */
  presentationBornes?: boolean;
  /** Affecter un intervenant depuis la bulle du repère (null = retirer). */
  onAssign?: (id: string, technicien: string | null) => void;
  /** Techniciens actifs (base de départ enregistrée + affectation depuis la carte). */
  techniciens?: MapTechnicien[];
  /** Affecter un chantier à un technicien du portail depuis la bulle de la carte. */
  onAssignTechnicien?: (rdvId: string, technicienId: string | null, technicienNom: string | null) => void;
  /** Remplace les bases affichées (ex. base du sous-traitant). */
  bases?: { lat: number; lng: number; label: string }[];
  /** Position GPS en temps réel du technicien. */
  positionLive?: { lat: number; lng: number } | null;
  markers: MapMarker[];
  activeId?: string | null;
  onSelect?: (id: string) => void;
  height?: number;
  /** Itinéraire routier réel base → chantier sélectionné. */
  routeCoords?: [number, number][] | null;
  /** true si l'itinéraire est estimé (réseau routier indisponible) : ne pas tracer la ligne droite. */
  routeEstime?: boolean;
  /** Étiquette affichée directement sur la ligne verte d'arrivée (ex. "Départ → 1 · 35 min · 42 km"). */
  routeLabel?: string | null;
  /** Tracé routier réel de la tournée complète. */
  tourneeCoords?: [number, number][] | null;
  scrollWheelZoom?: boolean;
  /** Mode « programmer ensemble » : un clic sur un repère coche le chantier. */
  selectionMode?: boolean;
  /** Chantiers cochés, dans l'ordre de sélection. */
  selectedIds?: string[];
  onToggleSelect?: (id: string) => void;
  /** Tracé routier d'un chantier coché au suivant. */
  lienCoords?: [number, number][] | null;
  /** Tronçons routiers réels entre chantiers avec étiquette de durée posée sur la ligne GPS. */
  troncons?: { coords: [number, number][]; label?: string | null }[];
  /** Indique si la carte est actuellement visible à l'écran (mobile accordéon). */
  visible?: boolean;
}) {

  const el = useRef<HTMLDivElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const map = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layer = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const routeLayer = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const L = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byId = useRef<Record<string, any>>({});
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const moiRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const precisionRef = useRef<any>(null);
  /** Signature des repères déjà cadrés (évite de recadrer à chaque clic). */
  const fitRef = useRef<string>("");
  const [locationPending, setLocationPending] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  // Étiquette jour · heure sous chaque repère (repliable pour éviter la surcharge).
  const [afficherRdv, setAfficherRdv] = useState(true);
  const [afficherTechniciens, setAfficherTechniciens] = useState(true);

  function refreshSize() {
    if (!map.current) return;
    requestAnimationFrame(() => {
      map.current?.invalidateSize(false);
    });
    window.setTimeout(() => {
      map.current?.invalidateSize(false);
    }, 160);
  }

  function positionsUtiles() {
    const chantiersEnFrance = markers
      .filter((m) => m.lat >= 41.2 && m.lat <= 51.3 && m.lng >= -5.4 && m.lng <= 9.8)
      .map((m) => [m.lat, m.lng] as [number, number]);
    if (chantiersEnFrance.length) return chantiersEnFrance;
    return (basesRef.current ?? BASES).map((b) => [b.lat, b.lng] as [number, number]);
  }

  function cadrerChantiers() {
    const leaflet = L.current;
    if (!leaflet || !map.current) return;
    const positions = positionsUtiles();
    if (!positions.length) return;
    map.current.fitBounds(leaflet.latLngBounds(positions), {
      padding: [36, 36],
      maxZoom: 12,
    });
  }

  const assignRef = useRef(onAssign);
  assignRef.current = onAssign;
  const assignTechRef = useRef(onAssignTechnicien);
  assignTechRef.current = onAssignTechnicien;
  const techniciensRef = useRef(techniciens);
  techniciensRef.current = techniciens;
  const basesRef = useRef(basesProp);
  basesRef.current = basesProp;
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const mod = await import("leaflet");
      if (cancelled || !el.current || map.current) return;
      L.current = mod.default ?? mod;
      const leaflet = L.current;
      map.current = leaflet.map(el.current, {
        center: [46.9, -1.2],
        zoom: 6,
        scrollWheelZoom,
        attributionControl: true,
      });
      leaflet
        .tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
          maxZoom: 19,
          // Sur téléphone, charger les tuiles pendant le zoom et garder une marge : pas de carrés vides.
          updateWhenIdle: false,
          updateWhenZooming: true,
          keepBuffer: 4,
        })
        .addTo(map.current);
      layer.current = leaflet.layerGroup().addTo(map.current);
      routeLayer.current = leaflet.layerGroup().addTo(map.current);
      drawMarkers();
      drawRoutes();
      refreshSize();
    })();
    return () => {
      cancelled = true;
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!map.current || !visible) return;
    refreshSize();
    window.setTimeout(() => cadrerChantiers(), 180);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, height]);

  useEffect(() => {
    if (!el.current || !map.current) return;
    const onResize = () => refreshSize();
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    const ro = new ResizeObserver(() => refreshSize());
    ro.observe(el.current);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      ro.disconnect();
    };
  }, []);

  function dot(
    color: string,
    active: boolean,
    n?: number,
    etat?: string,
    rang?: number | null,
    probleme?: boolean | null,
    enPause?: boolean,
    technicien?: string | null,
    enCours?: boolean,
    forme?: FormeCarte | null,
  ) {
    const coche = rang != null;
    if (probleme && !couleursTechniciens && !forme) color = COULEUR_PROBLEME;
    const size = coche ? 48 : active ? 44 : 34;
    const anneau = coche
      ? `box-shadow:0 0 0 6px #2563eb;`
      : `box-shadow:0 0 0 ${active ? 8 : 5}px ${presentationBornes ? color : etat ?? color}55;`;
    const texte = coche ? rang : (n ?? "");
    const attributs = `data-testid="repere-chantier" data-technicien="${escapeHtml(technicien ?? "")}" data-couleur="${color}" data-selectionne="${coche}"`;
    // Planning : la forme dit le client, la couleur dit l'avancement.
    if (forme) {
      const pastille = (fond: string, signe: string) =>
        `<span style="position:absolute;top:-7px;right:-7px;display:grid;place-items:center;min-width:16px;height:16px;border-radius:9999px;background:${fond};color:#fff;border:1.5px solid #fff;font:900 11px/1 system-ui">${signe}</span>`;
      return L.current.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<span ${attributs} data-forme="${forme}" style="position:relative;display:grid;place-items:center;width:${size}px;height:${size}px;filter:drop-shadow(0 0 ${active ? 7 : 3}px ${color}aa);${coche ? "outline:4px solid #2563eb;outline-offset:2px;border-radius:9999px;" : ""}"><svg width="${size}" height="${size}" viewBox="0 0 34 34" style="position:absolute;inset:0;display:block">${traceForme(forme, color)}</svg><span style="position:relative;color:#fff;font:800 ${coche ? 17 : active ? 15 : 12}px/1 system-ui;text-shadow:0 1px 2px rgba(0,0,0,.45)">${texte ?? ""}</span>${probleme ? pastille(COULEUR_PROBLEME, "!") : enPause ? pastille("#b45309", "Ⅱ") : ""}</span>`,
      });
    }
    // Triangle rouge = chantier signalé problématique / non conforme.
    if (probleme) {
      return L.current.divIcon({
        className: "",
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `<span ${attributs} data-forme="triangle" style="position:relative;display:grid;place-items:center;width:${size}px;height:${size}px;filter:drop-shadow(0 0 ${active ? 6 : 3}px ${color}66);${coche ? 'outline:3px solid #2563eb;outline-offset:3px;' : ''}"><svg width="${size}" height="${size}" viewBox="0 0 34 34" style="display:block"><polygon points="17,2.5 32,31.5 2,31.5" fill="${color}" stroke="${couleursTechniciens || presentationBornes ? COULEUR_PROBLEME : "#fff"}" stroke-width="2.5" stroke-linejoin="round"/></svg><span style="position:absolute;top:calc(50% + 5px);left:50%;transform:translateX(-50%);color:#fff;font:800 ${active ? 13 : 11}px/1 system-ui">${texte ?? ""}</span></span>`,
      });
    }
    // Même ancien rectangle à moitié rempli en cours/en pause ; jaune en pilotage,
    // couleur d’affectation conservée dans les accès techniciens.
    if (enPause || enCours) {
      const largeur = size;
      const hauteur = Math.round(size * 0.78);
      const remplissage = couleursTechniciens ? color : "#facc15";
      return L.current.divIcon({
        className: "",
        iconSize: [largeur, hauteur],
        iconAnchor: [largeur / 2, hauteur / 2],
        html: `<span ${attributs} data-forme="${enPause ? 'pause' : 'en_cours'}" data-remplissage="${remplissage}" style="position:relative;display:grid;place-items:center;width:${largeur}px;height:${hauteur}px;border-radius:7px;background:linear-gradient(to top,${remplissage} 0 50%,#fff 50% 100%);border:3px solid ${enPause ? '#f59e0b' : remplissage};${anneau}color:#0f172a;font:800 ${active ? 15 : 12}px/1 system-ui">${texte ?? ""}${enPause ? '<span style="position:absolute;top:-10px;right:-9px;background:#f59e0b;color:#0f172a;border-radius:3px;padding:0 2px;font:800 11px/1.3 system-ui">Ⅱ</span>' : ''}</span>`,
      });
    }
    // Cercle habituel pour le planning et les autres statuts.
    return L.current.divIcon({
      className: "",
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      html: `<span ${attributs} data-forme="rond" style="display:grid;place-items:center;width:${size}px;height:${size}px;border-radius:9999px;background:${coche && !couleursTechniciens && !presentationBornes ? "#2563eb" : color};border:3px solid #fff;${anneau}color:#fff;font:800 ${coche ? 18 : active ? 16 : 13}px/1 system-ui">${texte}</span>`,
    });
  }

  function drawMarkers() {
    const leaflet = L.current;
    if (!leaflet || !layer.current) return;
    layer.current.clearLayers();
    byId.current = {};

    const basesTech = (techniciensRef.current ?? [])
      .filter((t) => t.base_lat != null && t.base_lng != null && Number.isFinite(Number(t.base_lat)) && Number.isFinite(Number(t.base_lng)))
      .map((t) => ({
        lat: Number(t.base_lat),
        lng: Number(t.base_lng),
        nom: t.nom,
        label: t.base_adresse ? `${t.nom} · Départ : ${t.base_adresse}` : `${t.nom} · Point de départ`,
      }));

    const basesFallback = (basesRef.current ?? BASES).map((b) => ({
      lat: b.lat,
      lng: b.lng,
      nom: b.label.split("·")[0]?.trim() || b.label,
      label: `Départ · ${b.label}`,
    }));
    const nomsEnregistres = new Set(basesTech.map((b) => b.nom.trim().split(/\s+/)[0]?.toLowerCase() ?? ""));
    const basesAffichees =
      basesTech.length > 0
        ? [...basesTech, ...basesFallback.filter((b) => !nomsEnregistres.has(b.nom.trim().split(/\s+/)[0]?.toLowerCase() ?? ""))]
        : basesFallback;

    basesAffichees.forEach((b) => {
      leaflet
        .marker([b.lat, b.lng], {
          zIndexOffset: 900,
          icon: leaflet.divIcon({
            className: "",
            iconSize: [0, 0],
            iconAnchor: [0, 0],
            html: technicienIconHtml(b.nom, presentationBornes),
          }),
        })
        .addTo(layer.current)
        .bindTooltip(escapeHtml(b.label), { direction: "top", offset: [0, -34] });
    });

    if (positionLive) {
      leaflet
        .marker([positionLive.lat, positionLive.lng], {
          zIndexOffset: 1200,
          icon: leaflet.divIcon({
            className: "",
            iconSize: [20, 20],
            iconAnchor: [10, 10],
            html: `<span data-testid="position-partagee" style="display:block;width:20px;height:20px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 6px rgba(37,99,235,0.28)"></span>`,
          }),
        })
        .addTo(layer.current)
        .bindTooltip("Ma position en direct", { direction: "top" });
    }

    markers.forEach((m, i) => {
      const etat = STATUT_COLORS[m.statut ?? "planifie"] ?? STATUT_COLORS.planifie;
      const idx = selectedIds.indexOf(m.id);
      // Priorité : problématique (rouge) > en pause (orange) > couleur du partenaire > statut.
      // En mode sélection, un chantier non coché reste gris mort (en attente de choix).
      const color = presentationBornes
        ? m.couleur || (m.technicien ? "#16a34a" : "#f59e0b")
        : couleursTechniciens
        ? couleurTechnicien(m.technicien)
        : selectionMode && idx < 0 && !m.probleme
          ? "#94a3b8"
          : m.probleme
            ? COULEUR_PROBLEME
            : m.statut === "en_pause"
              ? STATUT_COLORS.en_pause
              : m.couleur || etat;
      const rang = idx >= 0 ? idx + 1 : null;
      const mk = leaflet
        .marker([m.lat, m.lng], {
          icon: dot(color, activeId === m.id, i + 1, etat, rang, m.probleme, m.statut === "en_pause", m.technicien, m.statut === "en_cours", m.forme),
        })
        .addTo(layer.current);
      if (m.triphase) {
        leaflet
          .marker([m.lat, m.lng], {
            interactive: false,
            zIndexOffset: 1000,
            icon: leaflet.divIcon({
              className: "",
              iconSize: [40, 18],
              iconAnchor: [-6, 30],
              html: `<span style="display:inline-block;padding:2px 6px;border-radius:6px;background:#facc15;color:#0f172a;border:2px solid #0f172a;font:900 11px/1 system-ui;white-space:nowrap">⚡ TRI</span>`,
            }),
          })
          .addTo(layer.current);
      }
      const rdv = afficherRdv && (!selectionMode || couleursTechniciens) ? rdvCourt(m.date) : null;
      if (rdv) {
        leaflet
          .marker([m.lat, m.lng], {
            interactive: false,
            zIndexOffset: 900,
            icon: leaflet.divIcon({
              className: "",
              iconSize: [0, 0],
              iconAnchor: [0, -16],
              html: `<span class="rdv-map-heure">${escapeHtml(rdv)}</span>`,
            }),
          })
          .addTo(layer.current);
      }
      if (affectationsVisibles && afficherTechniciens) {
        leaflet.marker([m.lat, m.lng], {
          interactive: false,
          zIndexOffset: 950,
          icon: leaflet.divIcon({
            className: "",
            iconSize: [0, 0],
            iconAnchor: [0, rdv ? -42 : -22],
            html: `<span class="rdv-map-heure">${escapeHtml(m.technicien ? `Affecté : ${m.technicien}` : 'À affecter')}</span>`,
          }),
        }).addTo(layer.current);
      }
      mk.bindTooltip(
        `<strong>${escapeHtml(m.label)}</strong>${m.date ? `<br>${escapeHtml(m.date)}` : ""}${affectationsVisibles ? `<br>${escapeHtml(m.technicien ? `Affecté : ${m.technicien}` : 'À affecter')}` : ''}`,
        { direction: "top", offset: [0, -18], className: "rdv-map-date-tooltip" },
      );
      mk.bindPopup(
        () => {
          const contenu = document.createElement("div");
          contenu.className = "rdv-map-popup-content";
          const titre = document.createElement("strong");
          titre.textContent = m.label;
          contenu.append(titre);
          if (affectationsVisibles) {
            const affectation = document.createElement('span');
            affectation.className = 'rdv-map-popup-accent';
            affectation.textContent = m.technicien ? `Affecté : ${m.technicien}` : 'À affecter';
            contenu.append(affectation);
          }
          for (const texte of [m.date, m.sub, m.trajet ? `Trajet : ${m.trajet}` : null]) {
            if (!texte) continue;
            const ligne = document.createElement("span");
            ligne.textContent = texte;
            if (texte === m.date) ligne.className = "rdv-map-popup-date";
            contenu.append(ligne);
          }
          const statut = document.createElement("span");
          statut.textContent = ({ planifie: "Planifié", confirme: "Confirmé", en_cours: "Travaux en cours", en_pause: "En pause", termine: "Terminé", realise: "Réalisé", annule: "Annulé" } as Record<string, string>)[m.statut ?? "planifie"] ?? m.statut ?? "";
          contenu.append(statut);
          if (selectionMode) {
            const aide = document.createElement("span");
            aide.className = "rdv-map-popup-accent";
            aide.textContent = rang ? `Coché n°${rang} — cliquez pour retirer` : "Cliquez pour cocher ce chantier";
            contenu.append(aide);
          }
          const listeTechs = techniciensRef.current ?? [];
          if (assignTechRef.current && listeTechs.length > 0 && !selectionMode) {
            const affectation = document.createElement("div");
            affectation.className = "rdv-map-assignment";
            const libelle = document.createElement("strong");
            libelle.textContent = `Technicien : ${m.technicien || "non affecté"}`;
            affectation.append(libelle);
            const actions = document.createElement("div");
            actions.className = "rdv-map-assignment-actions";
            for (const t of listeTechs) {
              const bouton = document.createElement("button");
              bouton.type = "button";
              const actif = (m.technicien ?? "").trim().toLowerCase() === t.nom.trim().toLowerCase();
              bouton.className = actif ? "is-active" : "";
              bouton.textContent = t.nom.split(/\s+/)[0] ?? t.nom;
              bouton.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!window.confirm(`Affecter ce chantier (${m.label}) à ${t.nom} ?`)) return;
                assignTechRef.current?.(m.id, t.id, t.nom);
                mk.closePopup();
              });
              actions.append(bouton);
            }
            if (m.technicien) {
              const retirer = document.createElement("button");
              retirer.type = "button";
              retirer.textContent = "Retirer";
              retirer.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!window.confirm(`Retirer l’affectation de ${m.label} ?`)) return;
                assignTechRef.current?.(m.id, null, null);
                mk.closePopup();
              });
              actions.append(retirer);
            }
            affectation.append(actions);
            contenu.append(affectation);
          } else if (assignRef.current && !selectionMode) {
            const affectation = document.createElement("div");
            affectation.className = "rdv-map-assignment";
            const libelle = document.createElement("strong");
            libelle.textContent = `Intervenant : ${m.technicien || "non affecté"}`;
            affectation.append(libelle);
            const actions = document.createElement("div");
            actions.className = "rdv-map-assignment-actions";
            for (const technicien of TECHNICIENS) {
              const bouton = document.createElement("button");
              bouton.type = "button";
              bouton.className = m.technicien === technicien.nom ? "is-active" : "";
              bouton.textContent = technicien.nom.split(" ")[0] ?? technicien.nom;
              bouton.addEventListener("click", (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (!window.confirm(`Affecter ce chantier (${m.label}) à ${technicien.nom} ?`)) return;
                assignRef.current?.(m.id, technicien.nom);
                mk.closePopup();
              });
              actions.append(bouton);
            }
            affectation.append(actions);
            contenu.append(affectation);
          }
          return contenu;
        },
        { className: "rdv-popup", maxWidth: 280 },
      );
      mk.on("click", () => {
        if (selectionMode) onToggleSelect?.(m.id);
        onSelect?.(m.id);
      });
      byId.current[m.id] = mk;
    });


    const cle = markers.map((m) => m.id).join("|");
    if (markers.length && fitRef.current !== cle) {
      fitRef.current = cle;
      cadrerChantiers();
    }
  }

  function drawRoutes() {
    const leaflet = L.current;
    if (!leaflet || !routeLayer.current) return;
    routeLayer.current.clearLayers();

    const poserEtiquette = (coords: [number, number][], label: string | null | undefined, bg: string) => {
      if (!label) return;
      const mid = milieuTrace(coords);
      if (!mid) return;
      const badge = document.createElement("div");
      badge.textContent = label;
      badge.style.cssText = `background:${bg};color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.32);border:1.5px solid #fff;transform:translate(-50%,-50%);display:inline-block;pointer-events:none;`;
      leaflet
        .marker(mid, {
          interactive: false,
          zIndexOffset: 700,
          icon: leaflet.divIcon({
            className: "",
            html: badge.outerHTML,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        })
        .addTo(routeLayer.current);
    };

    // Tournée complète (réseau routier réel)
    if (tourneeCoords && tourneeCoords.length > 1) {
      leaflet
        .polyline(tourneeCoords, { color: "#0f172a", weight: 3, opacity: 0.35 })
        .addTo(routeLayer.current);
    }

    // Itinéraire réel vers le chantier sélectionné (pas de ligne droite à vol d'oiseau)
    if (routeCoords && routeCoords.length > 1 && !routeEstime) {
      leaflet
        .polyline(routeCoords, { color: "#16a34a", weight: 6, opacity: 0.25 })
        .addTo(routeLayer.current);
      leaflet
        .polyline(routeCoords, { color: "#16a34a", weight: 3, opacity: 0.95 })
        .addTo(routeLayer.current);
      poserEtiquette(routeCoords, routeLabel, "#15803d");
    }

    // Tronçons routiers réels entre chantiers (programmation groupée ou mesure entre deux chantiers)
    if (troncons && troncons.length > 0) {
      for (const t of troncons) {
        if (t.coords.length <= 1) continue;
        leaflet
          .polyline(t.coords, { color: "#2563eb", weight: 7, opacity: 0.2 })
          .addTo(routeLayer.current);
        leaflet
          .polyline(t.coords, { color: "#2563eb", weight: 4, opacity: 0.95 })
          .addTo(routeLayer.current);
        poserEtiquette(t.coords, t.label, "#1d4ed8");
      }
    } else if (lienCoords && lienCoords.length > 1) {
      leaflet
        .polyline(lienCoords, { color: "#2563eb", weight: 7, opacity: 0.2 })
        .addTo(routeLayer.current);
      leaflet
        .polyline(lienCoords, { color: "#2563eb", weight: 4, opacity: 0.95, dashArray: "10 8" })
        .addTo(routeLayer.current);
    }
  }

  useEffect(() => {
    drawMarkers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
   }, [markers, positionLive, selectedIds, selectionMode, basesProp, techniciens, afficherRdv, affectationsVisibles, afficherTechniciens, couleursTechniciens, presentationBornes]);

  useEffect(() => {
    const mk = activeId ? byId.current[activeId] : null;
    if (mk) mk.openPopup();
  }, [activeId]);

  useEffect(() => {
    drawRoutes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeCoords, routeEstime, routeLabel, tourneeCoords, lienCoords, troncons]);


  /** Centre la carte sur la position GPS réelle de l'appareil. */
  function maPosition() {
    setLocationError(null);
    if (!navigator.geolocation) { setLocationError('Localisation non disponible sur cet appareil.'); return; }
    if (!map.current) return;
    setLocationPending(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const leaflet = L.current;
        const p: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        if (moiRef.current) moiRef.current.remove();
        if (precisionRef.current) precisionRef.current.remove();
        precisionRef.current = leaflet
          .circle(p, {
            radius: Math.max(pos.coords.accuracy, 10),
            color: "#2563eb",
            weight: 1,
            fillColor: "#2563eb",
            fillOpacity: 0.08,
          })
          .addTo(map.current);
        moiRef.current = leaflet
          .circleMarker(p, {
            radius: 8,
            color: "#fff",
            weight: 3,
            fillColor: "#2563eb",
            fillOpacity: 1,
          })
          .addTo(map.current)
          .bindTooltip(`Ma position · précision ${Math.round(pos.coords.accuracy)} m`, { direction: "top" });
        map.current.setView(p, pos.coords.accuracy <= 100 ? 15 : 13);
        setLocationPending(false);
      },
      (error) => {
        setLocationError(messageErreurLocalisation(error.code));
        setLocationPending(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <div className="relative isolate w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-border">
      <div ref={el} role="region" aria-label="Carte des interventions" style={{ height, background: "#eef1ee" }} className="w-full min-w-0 max-w-full" />
      {locationError && <p role="alert" className="absolute bottom-16 left-3 right-3 z-[500] rounded-md border border-destructive bg-card p-3 text-sm text-foreground">{locationError}</p>}
      {affectationsVisibles && (
        <div className="absolute top-3 right-3 z-[500]">
          <Button type="button" size="sm" variant={afficherTechniciens ? 'default' : 'secondary'} aria-pressed={afficherTechniciens} onClick={() => setAfficherTechniciens(v => !v)} className="h-9 gap-1.5 rounded-full shadow-md">
            <Users className="h-4 w-4" />{afficherTechniciens ? 'Masquer les techniciens' : 'Afficher les techniciens'}
          </Button>
        </div>
      )}
      {markers.some((m) => m.date) && (
        <div className={`absolute right-3 z-[500] ${affectationsVisibles ? 'top-14' : 'top-3'}`}>
          <Button
            type="button"
            size="sm"
            variant={afficherRdv ? "default" : "secondary"}
            onClick={() => setAfficherRdv((v) => !v)}
            aria-pressed={afficherRdv}
            className="h-9 gap-1.5 rounded-full shadow-md"
          >
            <CalendarClock className="h-4 w-4" />
            {afficherRdv ? "Masquer les RDV" : "Afficher les RDV"}
          </Button>
        </div>
      )}
      <div className="absolute bottom-3 left-3 z-[500]">
        <Button
          type="button"
          size="icon"
          onClick={maPosition}
          disabled={locationPending}
          className="h-11 w-11 rounded-full shadow-md"
          title="Afficher ma position"
          aria-label="Afficher ma position"
        >
          <LocateFixed className={locationPending ? "h-5 w-5 animate-pulse" : "h-5 w-5"} />
        </Button>
      </div>
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

/** « lun. 7 · 10:00 » à partir de la date du repère (ISO ou « AAAA-MM-JJ · créneau »). */
function rdvCourt(d?: string | null) {
  if (!d) return null;
  const iso = d.match(/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?/);
  if (!iso) return d.slice(0, 18);
  const complet = iso[0].length > 10;
  const dt = new Date(complet ? iso[0] : `${iso[0]}T12:00:00`);
  if (Number.isNaN(dt.getTime())) return null;
  const jour = dt.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric" });
  const heure = complet
    ? dt.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })
    : (d.slice(10).match(/\d{1,2}[:h]\d{2}/)?.[0].replace("h", ":") ?? "");
  return [jour, heure].filter(Boolean).join(" · ");
}
