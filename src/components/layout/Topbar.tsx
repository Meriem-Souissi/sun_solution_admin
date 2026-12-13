"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { formatRelative, initials } from "@/lib/format";
import { adminUser, notifications as notificationsMock } from "@/mocks/admin";
import { MAINTENANT } from "@/mocks/maintenant";

// Icône affichée selon le type de notification
const NOTIF_ICONS: Record<string, IconName> = {
  etude: "clipboard",
  message: "mail",
  devis: "cart",
};

// Style commun des deux menus déroulants (notifications et compte)
const DROPDOWN_CLASS =
  "animate-step-in absolute right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-(--line) bg-white shadow-[0_20px_40px_-20px_rgba(23,36,46,0.4)]";

export default function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  // Menu ouvert : "notifs", "user" ou null (aucun)
  const [openMenu, setOpenMenu] = useState<"notifs" | "user" | null>(null);
  // Copie locale des notifications pour pouvoir les marquer comme lues
  const [notifs, setNotifs] = useState(notificationsMock);
  const menusRef = useRef<HTMLDivElement>(null);

  // Ferme le menu ouvert quand on clique ailleurs dans la page
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menusRef.current && !menusRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const unreadCount = notifs.filter((n) => !n.lue).length;

  function markAllAsRead() {
    setNotifs(notifs.map((n) => ({ ...n, lue: true })));
  }

  function markAsRead(id: string) {
    setNotifs(notifs.map((n) => (n.id === id ? { ...n, lue: true } : n)));
    setOpenMenu(null);
  }

  return (
    <header className="sticky top-0 z-30 print:hidden border-b border-(--line) bg-(--cream)/85 backdrop-blur-md">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        {/* Bouton « burger » : visible seulement sur mobile/tablette */}
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Ouvrir le menu"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-(--line) bg-white text-(--ink) lg:hidden cursor-pointer"
        >
          <Icon name="menu" size={19} />
        </button>

        {/* Recherche globale (interface uniquement, pas encore fonctionnelle) */}
        <div className="relative hidden max-w-md flex-1 sm:block">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--slate)"
          />
          <input
            type="search"
            placeholder="Rechercher un client, un produit, une demande…"
            className="h-10 w-full rounded-full border border-(--line) bg-white pl-10 pr-4 text-sm text-(--ink) outline-none placeholder:text-(--slate)/70 focus:border-(--forest)"
          />
        </div>

        <div ref={menusRef} className="ml-auto flex items-center gap-2">
          {/* ----- Notifications ----- */}
          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setOpenMenu(openMenu === "notifs" ? null : "notifs")}
              className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-colors",
                openMenu === "notifs"
                  ? "border-(--forest) bg-(--forest) text-(--cream)"
                  : "border-(--line) bg-white text-(--ink) hover:border-(--forest) hover:text-(--forest)",
              )}
            >
              <Icon name="bell" size={19} />
              {/* Pastille rouge avec le nombre de non lues */}
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-(--terracotta) px-1 text-[10px] font-bold text-white ring-2 ring-(--cream)">
                  {unreadCount}
                </span>
              )}
            </button>

            {openMenu === "notifs" && (
              // Sur mobile (max-sm), le menu prend toute la largeur de l'écran pour ne pas être coupé
              <div className={cn(DROPDOWN_CLASS, "w-88 max-sm:fixed max-sm:inset-x-4 max-sm:top-18 max-sm:w-auto")}>
                <div className="flex items-center justify-between border-b border-(--line) px-4 py-3">
                  <p className="text-sm font-bold text-(--ink)">Notifications</p>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      className="text-xs font-semibold text-(--forest-soft) hover:text-(--forest) cursor-pointer"
                    >
                      Tout marquer comme lu
                    </button>
                  )}
                </div>

                <ul className="max-h-80 overflow-y-auto">
                  {notifs.map((n) => (
                    <li key={n.id}>
                      <Link
                        href={n.href}
                        onClick={() => markAsRead(n.id)}
                        className={cn(
                          "flex gap-3 border-b border-(--line) px-4 py-3 hover:bg-(--sage)/60",
                          !n.lue && "bg-(--warning-bg)/50", // fond orangé si non lue
                        )}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--sage) text-(--forest)">
                          <Icon name={NOTIF_ICONS[n.type]} size={16} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-(--ink)">{n.titre}</span>
                          <span className="block truncate text-xs text-(--slate)">{n.description}</span>
                          <span className="block text-[11px] text-(--slate)/80">{formatRelative(n.date, MAINTENANT)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* ----- Compte administrateur ----- */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "user" ? null : "user")}
              className="flex items-center gap-2 rounded-full border border-(--line) bg-white py-1 pl-1 pr-2.5 hover:border-(--forest) cursor-pointer"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-(--forest) text-xs font-bold text-(--cream)">
                {initials(adminUser.nom)}
              </span>
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-[13px] font-semibold text-(--ink)">Administrateur</span>
                <span className="block text-[11px] text-(--slate)">{adminUser.email}</span>
              </span>
              <Icon name="chevron-down" size={15} className="text-(--slate)" />
            </button>

            {openMenu === "user" && (
              <div className={cn(DROPDOWN_CLASS, "w-56 py-1.5")}>
                <MenuLink href="/compte" icon="user" onClick={() => setOpenMenu(null)}>
                  Mon compte
                </MenuLink>
                <MenuLink href="/parametres" icon="settings" onClick={() => setOpenMenu(null)}>
                  Paramètres
                </MenuLink>
                <div className="my-1.5 border-t border-(--line)" />
                <MenuLink href="/connexion" icon="logout" onClick={() => setOpenMenu(null)} danger>
                  Déconnexion
                </MenuLink>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

// Lien du menu « compte »
function MenuLink({
  href,
  icon,
  onClick,
  danger = false,
  children,
}: {
  href: string;
  icon: IconName;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "mx-1.5 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm",
        danger
          ? "text-(--terracotta) hover:bg-(--danger-bg)"
          : "text-(--ink) hover:bg-(--sage) hover:text-(--forest)",
      )}
    >
      <Icon name={icon} size={16} />
      {children}
    </Link>
  );
}
