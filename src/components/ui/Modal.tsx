"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import Button from "./Button";
import Icon from "./Icon";

export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const panneauRef = useRef<HTMLDivElement>(null);

  // Accessibilité clavier : à l'ouverture, le curseur va dans la fenêtre
  // (1er champ s'il y en a un, sinon la fenêtre elle-même) ; à la fermeture,
  // il revient sur le bouton qui l'avait ouverte.
  useEffect(() => {
    if (!open) return;
    const avant = document.activeElement as HTMLElement | null;
    const premierChamp = panneauRef.current?.querySelector<HTMLElement>("input, select, textarea");
    (premierChamp ?? panneauRef.current)?.focus();
    return () => avant?.focus();
  }, [open]);

  // Fermeture avec la touche Échap + Tab qui reste dans la fenêtre + blocage du défilement de la page
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key !== "Tab" || !panneauRef.current) return;
      // Liste des éléments atteignables au clavier dans la fenêtre
      const elements = [
        ...panneauRef.current.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
        ),
      ];
      if (elements.length === 0) return;
      const premier = elements[0];
      const dernier = elements[elements.length - 1];
      const actif = document.activeElement;
      // Au bout de la liste, on repart de l'autre côté (au lieu de sortir de la fenêtre)
      if (e.shiftKey && (actif === premier || actif === panneauRef.current)) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && actif === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl" };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <div
        className="animate-fade-in absolute inset-0 bg-(--ink)/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        ref={panneauRef}
        tabIndex={-1} // pour pouvoir recevoir le focus à l'ouverture
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={cn(
          "animate-step-in relative w-full rounded-2xl bg-white shadow-2xl outline-none",
          widths[size],
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-(--line) px-6 py-4">
          <div>
            <h2 id="modal-title" className="text-lg font-bold text-(--ink)">
              {title}
            </h2>
            {description && (
              <p className="mt-0.5 text-sm text-(--slate)">{description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-full p-1.5 text-(--slate) hover:bg-(--sage) hover:text-(--forest) cursor-pointer"
          >
            <Icon name="x" size={18} />
          </button>
        </div>
        {children && <div className="max-h-[65vh] overflow-y-auto px-6 py-5">{children}</div>}
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-(--line) bg-(--cream) px-6 py-4 rounded-b-2xl">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/** Fenêtre de confirmation (suppression, changement important…). */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirmer",
  danger = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            icon={danger ? "trash" : "check"}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex gap-3">
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
            danger
              ? "bg-(--danger-bg) text-(--terracotta)"
              : "bg-(--sage) text-(--forest)",
          )}
        >
          <Icon name={danger ? "alert" : "info"} size={19} />
        </span>
        <p className="pt-2 text-sm text-(--slate)">{message}</p>
      </div>
    </Modal>
  );
}
