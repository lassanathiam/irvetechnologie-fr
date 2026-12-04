import type React from "react";
import { CheckCircle2 } from "lucide-react";
export function EtapeMission({
  titre,
  detail,
  etat,
  icone,
  dernier = false,
  children,
}: {
  titre: string;
  detail?: string;
  etat: "termine" | "active" | "attente";
  icone: React.ReactNode;
  dernier?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={`relative grid grid-cols-[32px_minmax(0,1fr)] gap-3 ${dernier ? "" : "pb-6"}`}>
      {!dernier && <span className={`absolute left-[15px] top-8 h-[calc(100%-1rem)] w-0.5 ${etat === "termine" ? "bg-mission-done" : "bg-border"}`} />}
      <span className={`relative z-10 grid h-8 w-8 place-items-center rounded-full [&_svg]:h-4 [&_svg]:w-4 ${etat === "termine" ? "bg-mission-done text-mission-on-header" : etat === "active" ? "bg-mission-date text-mission-on-header ring-4 ring-mission-step-ring dark:ring-mission-step-ring-dark" : "bg-muted text-muted-foreground"}`}>
        {etat === "termine" ? <CheckCircle2 /> : icone}
      </span>
      <div className={`min-w-0 max-w-full overflow-hidden rounded-lg p-3 ${etat === "active" ? "border border-mission-date-label bg-mission-step-background dark:border-mission-step-border-dark dark:bg-mission-step-ring-dark/30" : ""}`}>
        <h4 className={`break-words font-bold ${etat === "attente" ? "text-muted-foreground" : "text-foreground"}`}>{titre}</h4>
        <p className="mt-0.5 break-words text-xs text-muted-foreground">{detail}</p>
        {children}
      </div>
    </div>
  );
}

