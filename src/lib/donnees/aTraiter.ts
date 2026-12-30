/* ------------------------------------------------------------------
   Données du menu et de la barre du haut (« Data Access Layer ») :
   - les pastilles du menu latéral ;
   - la cloche « À traiter » : les demandes qui attendent une action.

   Une seule fonction (lireDonneesMenu) sert au layout ET à l'actualisation
   automatique (src/actions/menu.ts) : les deux renvoient exactement le même format.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { compterDemandesNouvelles } from "@/lib/donnees/devisPanier";
import { compterAlertesStock } from "@/lib/donnees/equipements";
import { compterEtudesNouvelles } from "@/lib/donnees/etudes";
import { compterMessagesNonLus } from "@/lib/donnees/messages";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import { TYPE_PROJET_LABELS } from "@/lib/statuts";
import type { DonneesMenu, ElementATraiter } from "@/types";

const MAX_A_TRAITER = 10; // nombre de lignes de la cloche
const APERCU_MESSAGE = 70; // début du message affiché dans la cloche (caractères)

/**
 * Les demandes qui attendent une action, de la plus récente à la plus ancienne (10 au plus) :
 * études « Nouveau », demandes panier « Nouvelle », messages « Non lu ».
 * Pas de « lu / non lu » à part : une ligne disparaît quand la demande est traitée.
 */
export async function listerATraiter(): Promise<ElementATraiter[]> {
  await verifierSession();
  await connection();

  // Les 10 plus récentes de CHAQUE rubrique (lues en même temps) :
  // les 10 plus récentes au total sont forcément parmi elles
  const [etudes, demandes, messages] = await Promise.all([
    prisma.etude.findMany({
      where: { statut: "nouveau" },
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      take: MAX_A_TRAITER,
      select: { id: true, nom: true, typeProjet: true, dateCreation: true },
    }),
    prisma.demandePanier.findMany({
      where: { statut: "nouvelle" },
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      take: MAX_A_TRAITER,
      select: {
        id: true,
        nom: true,
        dateCreation: true,
        lignes: { orderBy: { position: "asc" }, select: { produit: true, quantite: true } },
      },
    }),
    prisma.message.findMany({
      where: { statut: "non_lu" },
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      take: MAX_A_TRAITER,
      select: { id: true, nom: true, message: true, dateCreation: true },
    }),
  ]);

  // Chaque demande → une ligne de la cloche
  const elements: ElementATraiter[] = [
    ...etudes.map((e) => ({
      id: `etude-${e.id}`,
      type: "etude" as const,
      titre: "Nouvelle demande d'étude",
      description: `${e.nom} — ${TYPE_PROJET_LABELS[e.typeProjet]}`,
      date: e.dateCreation.toISOString(),
      href: `/etudes/${e.id}`,
    })),
    ...demandes.map((d) => ({
      id: `devis-${d.id}`,
      type: "devis" as const,
      titre: "Demande de devis (panier)",
      // « Nom — 8 × JONSOL 550 Wc, 1 × Huawei SUN2000 (4 kW) » (la ligne est coupée à l'affichage si trop longue)
      description: `${d.nom} — ${d.lignes.map((l) => `${l.quantite} × ${l.produit}`).join(", ")}`,
      date: d.dateCreation.toISOString(),
      href: `/devis-panier/${d.id}`,
    })),
    ...messages.map((m) => {
      // Début du message, sur une ligne (les retours à la ligne deviennent des espaces) ; « … » s'il est coupé
      const texte = m.message.replace(/\s+/g, " ").trim();
      const apercu = texte.length > APERCU_MESSAGE ? `${texte.slice(0, APERCU_MESSAGE).trimEnd()}…` : texte;
      return {
        id: `message-${m.id}`,
        type: "message" as const,
        titre: "Nouveau message",
        description: `${m.nom} — « ${apercu} »`,
        date: m.dateCreation.toISOString(),
        href: `/messages/${m.id}`,
      };
    }),
  ];

  // Les plus récentes d'abord, toutes rubriques mélangées (les dates ISO se comparent comme du texte)
  return elements.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MAX_A_TRAITER);
}

/** Pastilles du menu + cloche, lues en même temps, avec l'heure de la lecture. */
export async function lireDonneesMenu(): Promise<DonneesMenu> {
  const [etudes, devisPanier, messages, stock, aTraiter] = await Promise.all([
    compterEtudesNouvelles(),
    compterDemandesNouvelles(),
    compterMessagesNonLus(),
    compterAlertesStock(), // modèles en rupture ou au seuil d'alerte
    listerATraiter(),
  ]);
  return {
    compteurs: { etudes, devisPanier, messages, stock },
    aTraiter,
    maintenant: new Date().toISOString(),
  };
}
