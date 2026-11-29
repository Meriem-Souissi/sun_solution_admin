import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { StatutInfo } from "@/lib/statuts";
import type { Tone } from "@/types";

const TONES: Record<Tone, { box: string; dot: string }> = {
  neutral: { box: "bg-(--cream-2) text-(--slate)", dot: "bg-(--slate)" },
  info: { box: "bg-(--info-bg) text-(--forest-soft)", dot: "bg-(--sky)" },
  forest: { box: "bg-(--sage) text-(--forest)", dot: "bg-(--forest)" },
  gold: { box: "bg-(--warning-bg) text-(--gold-deep)", dot: "bg-(--gold)" },
  success: { box: "bg-(--success-bg) text-(--success)", dot: "bg-(--success)" },
  danger: { box: "bg-(--danger-bg) text-(--terracotta)", dot: "bg-(--terracotta)" },
};

/** Petite pastille colorée. */
export default function Badge({
  tone = "neutral",
  dot = false,
  className,
  children,
}: {
  tone?: Tone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.75 text-xs font-semibold whitespace-nowrap",
        TONES[tone].box,
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", TONES[tone].dot)} />}
      {children}
    </span>
  );
}

/** Pastille de statut à partir des dictionnaires de `lib/statuts.ts`. */
export function StatusBadge({ statut }: { statut: StatutInfo }) {
  return (
    <Badge tone={statut.tone} dot>
      {statut.label}
    </Badge>
  );
}

/** Badge « Top Vente » doré, comme sur les cartes produits du site. */
export function HighlightBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-(image:--sun) px-2.5 py-0.75 text-[11px] font-bold uppercase tracking-wide text-white">
      {children}
    </span>
  );
}
