"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { isActive, NAVIGATION } from "@/lib/navigation";
import type { NavCounters } from "@/types";

/**
 * Menu latéral bleu marine.
 * Fixe sur grand écran, tiroir coulissant sur mobile/tablette.
 */
export default function Sidebar({
  open,
  onClose,
  compteurs,
}: {
  open: boolean;
  onClose: () => void;
  compteurs: NavCounters; // pastilles du menu (calculées par le layout, sur le serveur)
}) {
  const pathname = usePathname();

  return (
    <>
      {/* Voile sombre derrière le tiroir mobile */}
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-40 bg-(--ink)/50 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-68 print:hidden flex-col bg-(--forest-deep) text-(--cream) transition-[transform,visibility] duration-300",
          "lg:visible lg:translate-x-0",
          // Tiroir fermé (petit écran) : invisible, donc hors d'atteinte de la touche Tab
          // (« visibility » change à la fin de l'animation, le tiroir glisse donc toujours)
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
          <Link href="/" onClick={onClose} className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1">
              <Image
                src="/images/logo.png"
                alt="Sun Solution"
                width={40}
                height={40}
                className="h-9 w-9 object-contain"
                priority
              />
            </span>
            <span className="leading-tight">
              <span className="block text-[15px] font-bold tracking-wide">SUN SOLUTION</span>
              <span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-(--gold)">
                Espace admin
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le menu"
            className="rounded-full p-1.5 text-(--cream)/70 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          >
            <Icon name="x" size={20} />
          </button>
        </div>

        {/* Trait dégradé « soleil » */}
        <div className="mx-5 h-0.75 rounded-full bg-(image:--sun) opacity-90" />

        {/* Navigation */}
        <nav className="no-scrollbar flex-1 overflow-y-auto px-3 py-5" aria-label="Menu principal">
          {NAVIGATION.map((group) => (
            <div key={group.title} className="mb-5">
              <p className="mb-2 px-3 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-(--cream)/45">
                {group.title}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  const count = item.counter ? compteurs[item.counter] : 0;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors",
                          active
                            ? "bg-white/12 text-white"
                            : "text-(--cream)/75 hover:bg-white/6 hover:text-white",
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-6 w-0.75 -translate-y-1/2 rounded-r-full bg-(--gold)" />
                        )}
                        <Icon
                          name={item.icon}
                          size={19}
                          className={active ? "text-(--gold)" : "text-(--cream)/60 group-hover:text-(--cream)"}
                        />
                        <span className="flex-1">{item.label}</span>
                        {count > 0 && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-(--gold) px-1.5 text-[11px] font-bold text-white">
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Lien vers le site public */}
        <div className="border-t border-white/10 p-4">
          <a
            href="https://sun-solution.vercel.app/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-3 text-[13px] text-(--cream)/80 transition-colors hover:bg-white/12 hover:text-white"
          >
            <span className="flex items-center gap-2.5">
              <Icon name="sun" size={17} className="text-(--gold)" />
              Voir le site public
            </span>
            <Icon name="external-link" size={15} />
          </a>
        </div>
      </aside>
    </>
  );
}
