/*
  Valeurs de départ des paramètres (les vraies informations de Sun Solution).

  Utilisées :
  - par le seed, pour créer la ligne « principal » si elle n'existe pas encore ;
  - si la ligne manque (base neuve) : la page Paramètres et la route du site public
    /api/site/contenu utilisent ces valeurs au lieu de planter.
  Ensuite, c'est la page Paramètres qui les modifie dans la base.
*/
import type { Prisma } from "@/generated/prisma/client"; // « import type » : rien de Prisma n'est chargé

export const PARAMETRES_DEFAUT = {
  // a) Coordonnées
  email: "contact@sun-sol.tn",
  telephone: "+216 71 781 089",
  adresse: "3 Rue Riadh, Mutuelleville, 1082 El Menzah, Tunis",
  lienMaps: "https://www.google.com/maps/place/CCDH+Training/@36.8348083,10.165009,17z",
  slogan: "Votre satisfaction est notre engagement",

  // b) Chiffres de la page d'accueil
  calculAuto: true,
  installations: 7,
  puissanceKwc: 1737.7,
  anneesExperience: 8,
  garantiePanneaux: 15,
  clientsSatisfaits: 98,

  // c) Notifications
  destinataires: ["contact@sun-sol.tn"],
  notifEtudes: true,
  notifMessages: true,
  notifDevisPanier: true,

  // d) Devis et stock
  tauxTva: 19,
  validiteJours: 30,
  texteBasDePage:
    "Matériel certifié, garantie constructeur. Installation réalisée par l'équipe technique Sun Solution.",
  seuilAlerteStock: 10,
} satisfies Omit<Prisma.ParametresCreateInput, "id" | "dateModification">; // même forme que la table
