import type { Parametres } from "@/types";

/*
  Paramètres fictifs (repris du site public).
  Ils sont aussi utilisés par l'éditeur de devis (coordonnées, TVA, validité, texte)
  et par le formulaire produit (seuil d'alerte stock par défaut).
*/
export const parametres: Parametres = {
  entreprise: {
    email: "info@sun-sol.tn",
    telephone: "+216 71 781 089",
    adresse: "Rue De Riadh, Mutuelleville, Tunisie",
    lienMaps: "https://www.google.com/maps/place/CCDH+Training/@36.8348083,10.165009,17z",
    slogan: "Votre satisfaction est notre engagement",
  },
  chiffres: {
    calculAuto: true,
    installations: 7,
    puissanceKwc: 1737.7,
    anneesExperience: 8,
    garantiePanneaux: 15,
    clientsSatisfaits: 98,
  },
  notifications: {
    destinataires: ["info@sun-sol.tn"],
    etudes: true,
    messages: true,
    devisPanier: true,
  },
  devis: {
    tauxTva: 19,
    validiteJours: 30,
    texteBasDePage:
      "Matériel certifié, garantie constructeur. Installation réalisée par l'équipe technique Sun Solution.",
    seuilAlerteStock: 10,
  },
};
