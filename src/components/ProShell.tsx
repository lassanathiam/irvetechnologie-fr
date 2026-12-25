import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calculator,
  CalendarClock,
  Building2,
  type LucideIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  ListChecks,
  Download,
  FileText,
  FolderLock,
  Handshake,
  Images,
  Inbox,
  LogOut,
  Bell,
  Menu,
  MonitorPlay,
  Receipt,
  Sparkles,
  PenLine,
  ShieldCheck,
  X,
  Zap,
  Target,
  Package,
  Settings,
  UserRound,
  Users,
  CopyX,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandLogo } from "@/components/BrandLogo";
import { COMPANY } from "@/lib/company";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { compterNotificationsNonLues } from "@/lib/notifications.functions";
import { RappelsRdvPopup } from "@/components/RappelsRdv";
import { PushEntretien } from "@/components/PushEntretien";

type LienPro = { to: string; label: string; icon: LucideIcon; externe?: boolean };

type NavigationGroup = { label: string; links: LienPro[] };

const NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    label: "Pilotage",
    links: [
      { to: "/controle", label: "Centre de contrôle", icon: MonitorPlay },
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/documents-recus", label: "Reçus partenaires", icon: Inbox },
    ],
  },
  {
    label: "Planning & Terrain",
    links: [
      { to: "/planning", label: "Planning", icon: CalendarClock },
      { to: "/techniciens", label: "Accès techniciens", icon: Users },
      { to: "/suivi", label: "Suivi administratif", icon: ListChecks },
      { to: "/stock", label: "Stock matériel", icon: Package },
      { to: "/realisations", label: "Photos", icon: Images },
    ],
  },
  {
    label: "Clients & Partenaires",
    links: [
      { to: "/demandes", label: "Demandes", icon: Inbox },
      { to: "/prospects", label: "Prospects", icon: Target },
      { to: "/partenaires", label: "Partenaires", icon: Handshake },
      { to: "/devis", label: "Devis", icon: FileText },
    ],
  },
  {
    label: "Finances",
    links: [
      { to: "/attachements", label: "Attachements", icon: ClipboardList },
      { to: "/factures", label: "Factures", icon: Receipt },
      { to: "/catalogue-commercial", label: "Catalogue et tarifs", icon: Calculator },
    ],
  },
  {
    label: "Administration",
    links: [
      { to: "/signatures", label: "Signatures", icon: PenLine },
      { to: "/rapports", label: "Rapports", icon: ClipboardCheck },
      { to: "/documents", label: "Documents", icon: FolderLock },
      { to: "/bornes-catalogue", label: "Bornes du site", icon: Zap },
      { to: "/tarifs-site", label: "Tarifs du site", icon: Settings },
      { to: "/calculateur-irve", label: "Calculateur IRVE", icon: Calculator, externe: true },
      { to: "/doublons", label: "Doublons", icon: CopyX },
    ],
  },
];

export function ProShell({
  children,
  dashboardReference = false,
  referenceStyle = false,
}: {
  children: React.ReactNode;
  dashboardReference?: boolean;
  referenceStyle?: boolean;
}) {
  const [menuOuvert, setMenuOuvert] = useState(false);
  const { pathname } = useLocation();
  const [polesOuverts, setPolesOuverts] = useState<Record<string, boolean>>({
    Pilotage: true,
  });
  useEffect(() => {
    const actif = NAVIGATION_GROUPS.find((g) =>
      g.links.some((l) => !l.externe && (pathname === l.to || pathname.startsWith(`${l.to}/`))),
    );
    if (actif) {
      setPolesOuverts((prev) => (prev[actif.label] ? prev : { ...prev, [actif.label]: true }));
    }
  }, [pathname]);
  const basculerPole = (label: string) =>
    setPolesOuverts((prev) => ({ ...prev, [label]: !prev[label] }));
  // Bouton arrière mobile : revient à la page précédente.
  const [peutRevenir, setPeutRevenir] = useState(false);
  useEffect(() => {
    setPeutRevenir(window.history.length > 1);
  }, []);
  const [reduit, setReduit] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const compter = useServerFn(compterNotificationsNonLues);
  const { data: nonLues } = useQuery({
    queryKey: ["notifications-non-lues"],
    queryFn: () => compter(),
    refetchInterval: 60_000,
  });
  // La cloche ne compte que l'exploitation ; les demandes clients ont leur pastille sur « Demandes ».
  const nbNonLues = nonLues?.exploitation ?? 0;
  const nbDemandes = nonLues?.demandes ?? 0;
  const visualReference = dashboardReference || referenceStyle;

  useEffect(() => {
    const key = "irve-mobile-welcome-dismissed";
    const dismissed = typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    if (!dismissed) setShowWelcome(true);
  }, []);

  const quitter = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  return (
    <div className={`pro-shell flex min-h-screen w-full bg-background text-foreground ${visualReference ? "pro-shell-reference" : ""}`}>
      <aside
        className={`pro-sidebar fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-sidebar-line bg-sidebar/90 text-sidebar-foreground backdrop-blur-xl transition-[width,transform] duration-200 md:sticky md:top-0 md:h-screen md:translate-x-0 ${
          menuOuvert ? "translate-x-0" : "-translate-x-full"
        } ${reduit ? "md:w-[4.5rem]" : "md:w-64"}`}
      >
        <div className="flex h-20 items-center justify-between gap-2 border-b border-sidebar-line px-4">
          <Link to="/" className="flex min-w-0 items-center gap-3" onClick={() => setMenuOuvert(false)}>
            <span className="pro-logo-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sidebar-accent">
              <BrandLogo className="h-8 w-8" />
            </span>
            {!reduit && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-display text-sm font-bold text-sidebar-title">Borne de l’Ouest</span>
                <span className="block truncate text-[9px] font-bold uppercase text-sidebar-accent">IRVE Technologie · Pro</span>
              </span>
            )}
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-title md:hidden"
            aria-label="Fermer le menu"
            onClick={() => setMenuOuvert(false)}
          >
            <X />
          </Button>
        </div>

        <nav className="flex-1 space-y-2 overflow-y-auto px-3 py-4" aria-label="Navigation de l’espace professionnel">
          {NAVIGATION_GROUPS.map((group) => {
            const ouvert = reduit || Boolean(polesOuverts[group.label]);
            return (
              <div key={group.label} className="space-y-1">
                {!reduit && (
                  <button
                    type="button"
                    onClick={() => basculerPole(group.label)}
                    aria-expanded={ouvert}
                    className="flex min-h-9 w-full items-center justify-between rounded-lg px-3 text-[11px] font-bold uppercase tracking-wider text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-title"
                  >
                    <span>{group.label}</span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${ouvert ? "rotate-180" : ""}`} />
                  </button>
                )}
                {ouvert && (
                  <div className="space-y-1">
                    {group.links.map(({ to, label, icon: Icon, externe }) =>
                      externe ? (
                        <a
                          key={`${to}-${label}`}
                          href={to}
                          target="_blank"
                          rel="noreferrer"
                          title={reduit ? label : undefined}
                          className={`pro-nav-link flex min-h-10 items-center gap-3 rounded-lg border border-transparent px-3 text-[13px] font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-hover hover:text-sidebar-title ${reduit ? "justify-center" : ""}`}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          {!reduit && <span className="flex-1">{label}</span>}
                          {!reduit && <span className="text-[10px] text-sidebar-muted">↗</span>}
                        </a>
                      ) : (
                        <Link
                          key={`${to}-${label}`}
                          to={to}
                          onClick={() => setMenuOuvert(false)}
                          title={reduit ? label : undefined}
                          className={`pro-nav-link flex min-h-10 items-center rounded-lg border border-transparent px-3 text-[13px] font-medium text-sidebar-foreground transition-colors hover:bg-sidebar-hover hover:text-sidebar-title ${reduit ? "justify-center" : "gap-3"}`}
                          activeProps={{ className: "pro-nav-active" }}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          {!reduit && <span>{label}</span>}
                          {to === "/demandes" && nbDemandes > 0 && (
                            <span
                              title="Nouvelles demandes clients"
                              className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold text-slate-950"
                            >
                              {nbDemandes > 99 ? "99+" : nbDemandes}
                            </span>
                          )}
                          {to === "/notifications" && nbNonLues > 0 && (
                            <span className="ml-auto inline-flex min-w-5 items-center justify-center rounded-full bg-sidebar-accent px-1.5 text-[11px] font-bold text-sidebar">
                              {nbNonLues > 99 ? "99+" : nbNonLues}
                            </span>
                          )}
                        </Link>
                      ),
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-sidebar-line p-3">
          {!reduit && !visualReference && (
            <div className="pro-certification mb-3 rounded-lg border border-sidebar-line bg-sidebar-hover p-3">
              <div className="flex items-center gap-2 text-sidebar-accent">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span className="text-xs font-bold">{COMPANY.qualifications}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-sidebar-muted">Installateur qualifié IRVE</p>
            </div>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={quitter}
            className={`w-full text-sidebar-foreground hover:bg-sidebar-hover hover:text-sidebar-title ${reduit ? "px-0" : "justify-start"}`}
            aria-label="Se déconnecter"
            title={reduit ? "Se déconnecter" : undefined}
          >
            <LogOut className="h-4 w-4" /> {!reduit && "Se déconnecter"}
          </Button>
        </div>
      </aside>

      {menuOuvert && (
        <button
          type="button"
          aria-label="Fermer le menu"
          className="fixed inset-0 z-40 bg-overlay md:hidden"
          onClick={() => setMenuOuvert(false)}
        />
      )}

      <div className="min-w-0 flex-1 overflow-x-hidden">
        <header className={`pro-header sticky top-0 z-30 flex h-16 items-center justify-between border-b px-3 backdrop-blur-xl sm:px-6 ${visualReference ? "border-dashboard-navy-line bg-dashboard-navy text-dashboard-on-navy" : "border-border bg-card/95"}`}>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Ouvrir le menu"
              onClick={() => setMenuOuvert(true)}
            >
              <Menu />
            </Button>
            {peutRevenir && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Retour à la page précédente"
                onClick={() => window.history.back()}
              >
                <ArrowLeft />
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              aria-label={reduit ? "Déplier le menu" : "Réduire le menu"}
              title={reduit ? "Déplier le menu" : "Réduire le menu"}
              onClick={() => setReduit((valeur) => !valeur)}
            >
              {reduit ? <ChevronRight /> : <ChevronLeft />}
            </Button>
             <span className={`hidden text-sm italic sm:block ${visualReference ? "text-dashboard-on-navy-muted" : "font-semibold text-muted-foreground"}`}>
                {visualReference ? "La mobilité électrique, un avenir durable" : "Centre de pilotage"}
             </span>
          </div>
          <div className="flex items-center gap-1.5">
            {visualReference ? (
              <>
                <ThemeToggle />
                <Link to="/notifications" aria-label="Notifications" className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-dashboard-on-navy hover:bg-dashboard-navy-raised">
                  <Bell className="h-5 w-5" />
                  {nbNonLues > 0 && <span className="absolute right-0 top-0 h-4 min-w-4 rounded-full bg-dashboard-alert px-1 text-center text-[9px] font-bold leading-4 text-dashboard-on-navy">{nbNonLues}</span>}
                </Link>
                <span className="mx-2 hidden h-8 w-px bg-dashboard-navy-line sm:block" />
                <UserRound className="hidden h-9 w-9 rounded-full bg-dashboard-on-navy p-1.5 text-dashboard-navy sm:block" />
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-bold text-dashboard-on-navy">Lassana Thiam</span>
                  <span className="block text-[11px] text-dashboard-on-navy-muted">Administrateur</span>
                </span>
              </>
            ) : (
              <>
                <Link
                  to="/installer"
                  aria-label="Installer l’application"
                  title="Installer l’application"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary"
                >
                  <Download className="h-4 w-4" />
                </Link>
                <ThemeToggle />
                <span className="hidden border-l border-border pl-4 text-right sm:block">
                  <span className="block text-xs font-bold text-foreground">IRVE Technologie</span>
                  <span className="block text-[11px] text-muted-foreground">Administrateur</span>
                </span>
              </>
            )}
          </div>
        </header>
        <main className="pro-main w-full max-w-full overflow-x-hidden p-3 sm:p-5 lg:p-6">
          {showWelcome && !visualReference && (
            <div className="mb-4 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 md:hidden">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                   <p className="text-sm font-semibold">Bienvenue sur IRVE Technologie Pro</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                     Planning, demandes, devis et interventions dans une seule application.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    window.localStorage.setItem("irve-mobile-welcome-dismissed", "1");
                    setShowWelcome(false);
                  }}
                  className="ml-auto rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Fermer le message de bienvenue"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
          <RappelsRdvPopup />
          <PushEntretien />
          {children}
        </main>
      </div>
    </div>
  );
}
