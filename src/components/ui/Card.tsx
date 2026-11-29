import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import Icon, { type IconName } from "./Icon";

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("admin-card", className)}>{children}</div>;
}

/** En-tête de carte : titre + actions éventuelles. */
export function CardHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-(--line) px-5 py-4">
      <div>
        <h2 className="text-[15px] font-bold text-(--ink)">{title}</h2>
        {description && (
          <p className="mt-0.5 text-[13px] text-(--slate)">{description}</p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("p-5", className)}>{children}</div>;
}

/** Carte de chiffre clé (tableau de bord). */
export function StatCard({
  label,
  value,
  icon,
  trend,
  accent = "forest",
}: {
  label: string;
  value: string | number;
  icon: IconName;
  trend?: string;
  accent?: "forest" | "gold" | "sky" | "terracotta";
}) {
  const accents = {
    forest: "bg-(--sage) text-(--forest)",
    gold: "bg-(--warning-bg) text-(--gold-deep)",
    sky: "bg-(--info-bg) text-(--forest-soft)",
    terracotta: "bg-(--danger-bg) text-(--terracotta)",
  };
  return (
    <div className="admin-card flex items-start gap-4 p-5">
      <span
        className={cn(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
          accents[accent],
        )}
      >
        <Icon name={icon} size={21} />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] text-(--slate)">{label}</p>
        <p className="text-2xl font-bold leading-tight text-(--ink)">{value}</p>
        {trend && <p className="mt-1 text-xs text-(--slate)">{trend}</p>}
      </div>
    </div>
  );
}
