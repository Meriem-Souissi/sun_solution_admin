import type { AdminNotification, AdminUser, NavCounters } from "@/types";
import { etatStock, lignesStock } from "@/lib/stock";
import { devisPanier } from "./devisPanier";
import { produits } from "./equipements";
import { etudes } from "./etudes";
import { messages } from "./messages";

/* Données fictives — aucune base de données n'est branchée. */

export const adminUser: AdminUser = {
  id: "adm-1",
  nom: "Administrateur Sun Solution",
  email: "info@sun-sol.tn",
  role: "administrateur",
};

// Compteurs des badges du menu : calculés à partir des données fictives
export const navCounters: NavCounters = {
  etudes: etudes.filter((e) => e.statut === "nouveau").length,
  messages: messages.filter((m) => m.statut === "non_lu").length,
  devisPanier: devisPanier.filter((d) => d.statut === "nouvelle").length,
  // Stock : nombre de modèles en rupture ou en stock faible (les alertes à traiter)
  stock: produits
    .flatMap((p) => lignesStock(p).map((l) => etatStock(l.stock, p.seuilAlerte)))
    .filter((etat) => etat !== "ok").length,
};

export const notifications: AdminNotification[] = [
  {
    id: "n-1",
    type: "etude",
    titre: "Nouvelle demande d'étude",
    description: "Sami Ben Ali — Autoproduction, Ariana",
    date: "2026-11-29T09:12:00+01:00",
    lue: false,
    href: "/etudes/16",
  },
  {
    id: "n-2",
    type: "message",
    titre: "Nouveau message de contact",
    description: "« Bonjour, je souhaite un devis pour l'installation… »",
    date: "2026-11-29T08:40:00+01:00",
    lue: false,
    href: "/messages/12",
  },
  {
    id: "n-3",
    type: "devis",
    titre: "Demande de devis (panier)",
    description: "8 × JONSOL 550 Wc, 1 × Huawei SUN2000 (4 kW)",
    date: "2026-11-28T17:05:00+01:00",
    lue: false,
    href: "/devis-panier/6",
  },
  {
    id: "n-4",
    type: "etude",
    titre: "Nouvelle demande d'étude",
    description: "Société Agri Kairouan — Pompage, Kairouan",
    date: "2026-11-28T15:40:00+01:00",
    lue: true,
    href: "/etudes/15",
  },
];
