/* ------------------------------------------------------------------
   Lecture des paramètres dans la base (« Data Access Layer »).

   La table est « à plat » (email, tauxTva, notifEtudes…) et n'a qu'UNE ligne (id « principal »).
   L'interface, elle, utilise le type Parametres en 4 groupes
   (entreprise, chiffres, notifications, devis) : on convertit ici.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { Parametres } from "@/types";

/**
 * Les paramètres, au format de l'interface.
 * - Ligne absente (base neuve, avant le seed) → valeurs par défaut, sans erreur.
 * - cache() : plusieurs demandes pendant la même visite = une seule lecture de la base.
 */
export const lireParametres = cache(async (): Promise<Parametres> => {
  // Seul l'admin connecté lit ces données (sinon → /connexion)
  await verifierSession();

  // Lire la base à CHAQUE visite, jamais pendant le build
  await connection();

  const ligne = (await prisma.parametres.findUnique({ where: { id: "principal" } })) ?? PARAMETRES_DEFAUT;

  // Conversion « format base » (à plat) → « format interface » (4 groupes)
  return {
    entreprise: {
      email: ligne.email,
      telephone: ligne.telephone,
      adresse: ligne.adresse,
      lienMaps: ligne.lienMaps,
      slogan: ligne.slogan,
    },
    chiffres: {
      calculAuto: ligne.calculAuto,
      installations: ligne.installations,
      puissanceKwc: ligne.puissanceKwc,
      anneesExperience: ligne.anneesExperience,
      garantiePanneaux: ligne.garantiePanneaux,
      clientsSatisfaits: ligne.clientsSatisfaits,
    },
    notifications: {
      destinataires: ligne.destinataires,
      etudes: ligne.notifEtudes,
      messages: ligne.notifMessages,
      devisPanier: ligne.notifDevisPanier,
    },
    devis: {
      tauxTva: Number(ligne.tauxTva), // Decimal (nombre exact de la base) → nombre JavaScript
      validiteJours: ligne.validiteJours,
      texteBasDePage: ligne.texteBasDePage,
      seuilAlerteStock: ligne.seuilAlerteStock,
    },
  };
});

/**
 * EXCEPTION : les 3 chiffres affichés sur la page de connexion, lisibles SANS être connecté.
 * Seulement ces 3 colonnes (déjà publiques sur le site) : le reste des paramètres
 * (adresse, TVA, destinataires…) reste réservé à l'admin connecté (lireParametres).
 */
export async function lireChiffresConnexion() {
  await connection(); // lecture à chaque visite, jamais pendant le build

  const ligne = await prisma.parametres.findUnique({
    where: { id: "principal" },
    select: { anneesExperience: true, garantiePanneaux: true, clientsSatisfaits: true },
  });
  return (
    ligne ?? {
      anneesExperience: PARAMETRES_DEFAUT.anneesExperience,
      garantiePanneaux: PARAMETRES_DEFAUT.garantiePanneaux,
      clientsSatisfaits: PARAMETRES_DEFAUT.clientsSatisfaits,
    }
  );
}

/**
 * Chiffres « automatiques » de la page d'accueil, calculés depuis les projets PUBLIÉS :
 * nombre d'installations et puissance totale (en kWc).
 * C'est PostgreSQL qui compte et additionne (aggregate) : les projets ne sont pas chargés un par un.
 */
export async function calculerChiffresAuto() {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lecture à chaque visite (voir lireParametres)

  const resultat = await prisma.projet.aggregate({
    where: { statut: "publie" }, // seulement les projets visibles sur le site
    _count: true, // → nombre d'installations
    _sum: { puissanceKwc: true }, // → puissance totale
  });

  // ?? 0 : aucun projet publié → la somme vaut null.
  // Arrondi à 1 décimale : additionner des nombres à virgule donne parfois 1737.6999999…
  const puissance = resultat._sum.puissanceKwc ?? 0;
  return {
    installations: resultat._count,
    puissanceKwc: Math.round(puissance * 10) / 10,
  };
}
