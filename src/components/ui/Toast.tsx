"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import Icon from "./Icon";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<((message: string, kind?: ToastKind) => void) | null>(
  null,
);

let nextId = 1;

/** Fournit `useToast()` à toute l'application. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, kind: ToastKind = "success") => {
      const id = nextId++;
      setToasts((list) => [...list, { id, kind, message }]);
      setTimeout(() => remove(id), 3500);
    },
    [remove],
  );

  const styles: Record<ToastKind, { box: string; icon: "check-circle" | "alert" | "info" }> = {
    success: { box: "border-l-(--success) text-(--success)", icon: "check-circle" },
    error: { box: "border-l-(--terracotta) text-(--terracotta)", icon: "alert" },
    info: { box: "border-l-(--forest) text-(--forest)", icon: "info" },
  };

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 right-4 left-4 z-60 flex flex-col items-end gap-2 sm:left-auto"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "animate-toast-in pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-(--line) border-l-4 bg-white px-4 py-3 shadow-lg",
              styles[t.kind].box,
            )}
          >
            <Icon name={styles[t.kind].icon} size={19} className="shrink-0" />
            <p className="flex-1 text-sm font-medium text-(--ink)">{t.message}</p>
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => remove(t.id)}
              className="text-(--slate) hover:text-(--ink) cursor-pointer"
            >
              <Icon name="x" size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const push = useContext(ToastContext);
  if (!push) throw new Error("useToast doit être utilisé dans <ToastProvider>.");
  return push;
}
