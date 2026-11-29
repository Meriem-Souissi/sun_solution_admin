import Link from "next/link";
import type { ReactNode } from "react";
import Icon from "./Icon";

export interface Crumb {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Fil d'Ariane">
      <ol className="flex flex-wrap items-center gap-1 text-[13px] text-(--slate)">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1">
              {item.href && !last ? (
                <Link href={item.href} className="hover:text-(--forest)">
                  {item.label}
                </Link>
              ) : (
                <span className={last ? "font-medium text-(--ink)" : undefined}>
                  {item.label}
                </span>
              )}
              {!last && <Icon name="chevron-right" size={14} />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** En-tête de page : fil d'Ariane, petit sur-titre doré, titre, actions. */
export default function PageHeader({
  title,
  eyebrow,
  description,
  breadcrumb,
  actions,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  breadcrumb?: Crumb[];
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 space-y-3">
      {breadcrumb && <Breadcrumb items={breadcrumb} />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          {eyebrow && <p className="section-title">{eyebrow}</p>}
          <h1 className="text-2xl font-bold tracking-tight text-(--ink) md:text-[28px]">
            {title}
          </h1>
          {description && (
            <p className="max-w-2xl text-sm text-(--slate)">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
