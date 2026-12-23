import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import Icon from "./Icon";

/* Champs de formulaire — même style que le formulaire /devis du site. */

interface FieldProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: ReactNode;
}

/** Libellé + champ + aide / erreur. */
export function Field({
  label,
  htmlFor,
  required,
  hint,
  error,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-semibold text-(--ink)"
        >
          {label}
          {required && <span className="text-(--terracotta)"> *</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="flex items-center gap-1 text-xs text-(--terracotta)">
          <Icon name="alert" size={13} />
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-(--slate)">{hint}</p>
      )}
    </div>
  );
}

export function Input({
  className,
  invalid,
  ...props
}: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input
      className={cn(
        "input-class",
        invalid && "border-(--terracotta) focus:border-(--terracotta)",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export function Textarea({
  className,
  invalid,
  rows = 4,
  ...props
}: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <textarea
      rows={rows}
      className={cn(
        "input-class resize-y leading-relaxed",
        invalid && "border-(--terracotta) focus:border-(--terracotta)",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function Select({
  options,
  placeholder,
  className,
  ...props
}: ComponentProps<"select"> & {
  options: SelectOption[];
  placeholder?: string;
}) {
  return (
    <div className="relative">
      <select
        className={cn("input-class appearance-none pr-10 cursor-pointer", className)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Icon
        name="chevron-down"
        size={16}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-(--slate)"
      />
    </div>
  );
}

/** Champ de recherche avec loupe. */
export function SearchInput({
  className,
  ...props
}: ComponentProps<"input">) {
  return (
    <div className={cn("relative", className)}>
      <Icon
        name="search"
        size={16}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--slate)"
      />
      {/* Nom lu par les lecteurs d'écran (le placeholder seul ne suffit pas) :
          « Rechercher : Nom, téléphone, e-mail… », sauf si un aria-label est donné */}
      <input
        type="search"
        aria-label={props.placeholder ? `Rechercher : ${props.placeholder}` : "Rechercher"}
        className="input-class pl-10"
        {...props}
      />
    </div>
  );
}

/** Interrupteur on/off (ex. produit en ligne / masqué). */
export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "inline-flex items-center gap-2.5 text-sm text-(--ink) select-none",
        disabled ? "opacity-50" : "cursor-pointer",
      )}
    >
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer",
          checked ? "bg-(--forest)" : "bg-(--line)",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
            checked && "translate-x-5",
          )}
        />
      </button>
      {label}
    </label>
  );
}

/** Choix sous forme de cartes radio (ex. type de client sur /devis). */
export function RadioCards({
  name,
  value,
  onChange,
  options,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <label
            key={o.value}
            className={cn(
              "flex items-center gap-2 rounded-[10px] border px-4 py-2.5 text-sm font-medium cursor-pointer transition-colors",
              active
                ? "border-(--forest) bg-(--sage) text-(--forest)"
                : "border-(--line) bg-(--cream) text-(--ink) hover:border-(--forest-soft)",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={active}
              onChange={() => onChange(o.value)}
              className="accent-(--forest)"
            />
            {o.label}
          </label>
        );
      })}
    </div>
  );
}
