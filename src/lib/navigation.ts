import type { IconName } from "@/components/ui/Icon";
import type { NavCounters } from "@/types";

// Forme d'une entrée du menu
type NavItem = {
  href: string; // adresse de la page
  label: string; // texte affiché
  icon: IconName; // icône (voir components/ui/Icon.tsx)
  counter?: keyof NavCounters; // compteur affiché en badge (lu dans la base par (admin)/layout.tsx)
};

/* Liste des entrées du menu latéral, rangées par groupe.
   Pour ajouter, renommer ou déplacer une entrée : modifier uniquement ce tableau. */

export const NAVIGATION: { title: string; items: NavItem[] }[] = [
  {
    title: "Pilotage",
    items: [{ href: "/", label: "Tableau de bord", icon: "dashboard" }],
  },
  {
    title: "Demandes clients",
    items: [
      {
        href: "/etudes",
        label: "Études",
        icon: "clipboard",
        counter: "etudes",
      },
      {
        href: "/messages",
        label: "Messages de contact",
        icon: "mail",
        counter: "messages",
      },
      {
        href: "/devis-panier",
        label: "Devis (panier)",
        icon: "cart",
        counter: "devisPanier",
      },
    ],
  },
  {
    // Gestion interne (jamais affichée sur le site)
    title: "Gestion",
    items: [{ href: "/stock", label: "Stock", icon: "archive", counter: "stock" }],
  },
  {
    title: "Contenu du site",
    items: [
      { href: "/equipements", label: "Équipements", icon: "panel" },
      { href: "/nouveautes", label: "Nouveautés", icon: "megaphone" },
      { href: "/projets", label: "Projets & références", icon: "briefcase" },
    ],
  },
  {
    title: "Administration",
    items: [{ href: "/parametres", label: "Paramètres", icon: "settings" }],
  },
];

/**
 * Indique si une entrée du menu doit être surlignée.
 * Ex. : sur « /etudes/12 », l'entrée « /etudes » est active.
 */
export function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}
