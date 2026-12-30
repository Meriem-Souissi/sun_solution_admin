"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { seDeconnecter } from "@/actions/connexion";
import Icon, { type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { formatRelative, initials } from "@/lib/format";
import type { AdminUser, ElementATraiter, NavCounters } from "@/types";
import RechercheGlobale from "./RechercheGlobale";

// Icône affichée selon la rubrique de la demande
const NOTIF_ICONS: Record<ElementATraiter["type"], IconName> = {
  etude: "clipboard",
  message: "mail",
  devis: "cart",
};

// Style commun des deux menus déroulants (notifications et compte)
const DROPDOWN_CLASS =
  "animate-step-in absolute right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-(--line) bg-white shadow-[0_20px_40px_-20px_rgba(23,36,46,0.4)]";

// admin : l'admin connecté (nom + e-mail), lu par le layout (admin)
export default function Topbar({
  admin,
  onMenuClick,
  aTraiter,
  compteurs,
  maintenant,
}: {
  admin: AdminUser;
  onMenuClick: () => void;
  aTraiter: ElementATraiter[]; // cloche : les 10 demandes à traiter les plus récentes
  compteurs: NavCounters; // nombres par rubrique (les mêmes que les pastilles du menu)
  maintenant: string; // heure de la lecture (ISO), pour « il y a 2 h »
}) {
  // Menu ouvert : "notifs", "user" ou null (aucun)
  const [openMenu, setOpenMenu] = useState<"notifs" | "user" | null>(null);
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

  // Total à traiter (toutes les demandes, pas seulement les 10 affichées)
  const total = compteurs.etudes + compteurs.devisPanier + compteurs.messages;
  // Liens du bas de la cloche : une rubrique par lien, avec son nombre
  const rubriques = [
    { label: "Études", href: "/etudes", nombre: compteurs.etudes },
    { label: "Devis panier", href: "/devis-panier", nombre: compteurs.devisPanier },
    { label: "Messages", href: "/messages", nombre: compteurs.messages },
  ];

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

        {/* Recherche globale : études, devis, messages, équipements, projets */}
        <RechercheGlobale />

        <div ref={menusRef} className="ml-auto flex items-center gap-2">
          {/* ----- Notifications ----- */}
          <div className="relative">
            <button
              type="button"
              aria-label={`À traiter : ${total} demande${total > 1 ? "s" : ""}`}
              onClick={() => setOpenMenu(openMenu === "notifs" ? null : "notifs")}
              className={cn(
                "relative flex h-10 w-10 items-center justify-center rounded-full border cursor-pointer transition-colors",
                openMenu === "notifs"
                  ? "border-(--forest) bg-(--forest) text-(--cream)"
                  : "border-(--line) bg-white text-(--ink) hover:border-(--forest) hover:text-(--forest)",
              )}
            >
              <Icon name="bell" size={19} />
              {/* Pastille rouge : nombre de demandes à traiter (99+ au-delà) */}
              {total > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-(--terracotta) px-1 text-[10px] font-bold text-white ring-2 ring-(--cream)">
                  {total > 99 ? "99+" : total}
                </span>
              )}
            </button>

            {openMenu === "notifs" && (
              // Sur mobile (max-sm), le menu prend toute la largeur de l'écran pour ne pas être coupé
              <div className={cn(DROPDOWN_CLASS, "w-88 max-sm:fixed max-sm:inset-x-4 max-sm:top-18 max-sm:w-auto")}>
                <div className="border-b border-(--line) px-4 py-3">
                  <p className="text-sm font-bold text-(--ink)">À traiter</p>
                  <p className="text-xs text-(--slate)">
                    {total === 0
                      ? "Aucune demande en attente."
                      : `${total} demande${total > 1 ? "s" : ""} en attente${total > aTraiter.length ? ` · les ${aTraiter.length} plus récentes` : ""}`}
                  </p>
                </div>

                {total === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-(--slate)">Rien à traiter pour le moment.</p>
                ) : (
                  <ul className="max-h-80 overflow-y-auto">
                    {aTraiter.map((n) => (
                      <li key={n.id}>
                        <Link
                          href={n.href}
                          onClick={() => setOpenMenu(null)}
                          className="flex gap-3 border-b border-(--line) px-4 py-3 hover:bg-(--sage)/60"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--sage) text-(--forest)">
                            <Icon name={NOTIF_ICONS[n.type]} size={16} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-(--ink)">{n.titre}</span>
                            <span className="block truncate text-xs text-(--slate)">{n.description}</span>
                            <span className="block text-[11px] text-(--slate)/80">
                              {formatRelative(n.date, new Date(maintenant))}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Une rubrique par lien, avec son nombre (utile au-delà de 10 demandes) */}
                <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 bg-(--cream) px-4 py-2.5 text-xs">
                  {rubriques.map((r) => (
                    <Link
                      key={r.href}
                      href={r.href}
                      onClick={() => setOpenMenu(null)}
                      className="font-semibold text-(--forest-soft) hover:text-(--forest) hover:underline"
                    >
                      {r.label} ({r.nombre})
                    </Link>
                  ))}
                </div>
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
                {initials(admin.nom)}
              </span>
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-[13px] font-semibold text-(--ink)">Administrateur</span>
                <span className="block text-[11px] text-(--slate)">{admin.email}</span>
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
                {/* Formulaire → Server Action : supprime la session (base + cookie) puis va sur /connexion */}
                <form action={seDeconnecter}>
                  <button
                    type="submit"
                    className="mx-1.5 flex w-[calc(100%-0.75rem)] cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-(--terracotta) hover:bg-(--danger-bg)"
                  >
                    <Icon name="logout" size={16} />
                    Déconnexion
                  </button>
                </form>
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
  children,
}: {
  href: string;
  icon: IconName;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="mx-1.5 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-(--ink) hover:bg-(--sage) hover:text-(--forest)"
    >
      <Icon name={icon} size={16} />
      {children}
    </Link>
  );
}
