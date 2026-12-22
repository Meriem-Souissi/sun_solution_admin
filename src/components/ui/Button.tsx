import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import Icon, { type IconName } from "./Icon";

// Couleurs de chaque variante
const VARIANTS = {
  // Dégradé orange « soleil » du site : action principale
  sun: "text-white bg-(image:--sun) hover:bg-(image:--sun-hover) shadow-[0_10px_22px_-10px_rgba(184,66,15,0.55)]",
  // Bleu marine du logo
  primary:
    "bg-(--forest) text-(--cream) hover:bg-(--forest-deep) shadow-[0_10px_22px_-10px_rgba(20,72,112,0.45)]",
  secondary:
    "bg-white text-(--ink) border border-(--line) hover:border-(--forest) hover:text-(--forest)",
  ghost: "text-(--slate) hover:bg-(--sage) hover:text-(--forest)",
  danger:
    "bg-(--terracotta) text-white hover:bg-[#b81b11] shadow-[0_10px_22px_-12px_rgba(217,33,21,0.55)]",
};

// Tailles
const SIZES = {
  sm: "h-8.5 px-3.5 text-[13px] gap-1.5",
  md: "h-10.5 px-5 text-[14px] gap-2",
};

type ButtonProps = {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  icon?: IconName; // icône à gauche du texte
  iconRight?: IconName; // icône à droite du texte
  href?: string; // si présent, le bouton devient un lien
  externe?: boolean; // lien hors de l'admin (site web, tel:, mailto:) → simple <a>
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  children?: ReactNode;
};

/**
 * Bouton arrondi aux couleurs Sun Solution.
 * - <Button onClick={...}>  → un vrai <button>
 * - <Button href="/page">   → un lien qui ressemble à un bouton
 */
export default function Button({
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  href,
  externe = false,
  type = "button",
  disabled,
  onClick,
  className,
  children,
}: ButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap cursor-pointer",
    "transition-all duration-200 hover:-translate-y-px",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
  const iconSize = size === "sm" ? 15 : 17;

  const content = (
    <>
      {icon && <Icon name={icon} size={iconSize} />}
      {children}
      {iconRight && <Icon name={iconRight} size={iconSize} />}
    </>
  );

  if (href && externe) {
    return (
      <a
        href={href}
        // Nouvel onglet seulement pour les sites web (pas pour tel: ou mailto:)
        target={href.startsWith("http") ? "_blank" : undefined}
        rel="noopener noreferrer"
        className={classes}
      >
        {content}
      </a>
    );
  }

  if (href) {
    return (
      <Link href={href} className={classes}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled} onClick={onClick} className={classes}>
      {content}
    </button>
  );
}

/** Petit bouton rond avec seulement une icône (ex. : modifier, supprimer). */
export function IconButton({
  icon,
  label,
  danger = false,
  disabled = false,
  onClick,
}: {
  icon: IconName;
  label: string; // texte lu par les lecteurs d'écran + infobulle
  danger?: boolean;
  disabled?: boolean; // bouton grisé, non cliquable
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white cursor-pointer transition-colors",
        "disabled:pointer-events-none disabled:opacity-40", // grisé quand désactivé
        danger
          ? "text-(--terracotta) hover:bg-(--danger-bg) hover:border-(--terracotta)"
          : "text-(--forest) hover:bg-(--forest) hover:text-(--cream) hover:border-(--forest)",
      )}
    >
      <Icon name={icon} size={16} />
    </button>
  );
}
