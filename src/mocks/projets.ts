import type { CategorieProjet, Projet } from "@/types";

/* Projets fictifs — repris de la page /projets du site public. */

export const CATEGORIES_PROJET: CategorieProjet[] = ["Centrale", "Résidentiel", "Collectivité", "Agriculture", "Off-Grid"];

// Les 24 gouvernorats de Tunisie (liste du champ « Gouvernorat »)
export const GOUVERNORATS = [
  "Ariana", "Béja", "Ben Arous", "Bizerte", "Gabès", "Gafsa", "Jendouba", "Kairouan",
  "Kasserine", "Kébili", "Le Kef", "Mahdia", "La Manouba", "Médenine", "Monastir", "Nabeul",
  "Sfax", "Sidi Bouzid", "Siliana", "Sousse", "Tataouine", "Tozeur", "Tunis", "Zaghouan",
];

export const projets: Projet[] = [
  {
    id: "centrale-sidi-bouzid",
    titre: "Centrale Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Sidi Bouzid",
    puissanceKwc: 1000,
    description: "Réalisation d'une centrale en régime d'autorisation.",
    image: "/images/projets/centrale.jpg",
    statut: "publie",
  },
  {
    id: "res-tunis",
    titre: "Autoconsommation Résidentielle",
    categorie: "Résidentiel",
    gouvernorat: "Tunis",
    puissanceKwc: 2.2,
    description: "Installation en toiture plate avec revente du surplus.",
    image: "/images/projets/résidentiel.jpg",
    statut: "publie",
  },
  {
    id: "eclairage-zaghouan",
    titre: "Éclairage Public Solaire",
    categorie: "Collectivité",
    gouvernorat: "Zaghouan",
    puissanceKwc: 11,
    description: "Système autonome de luminaires LED par panneaux solaires.",
    image: "/images/projets/eclairage public.jpg",
    statut: "publie",
  },
  {
    id: "pompage-gafsa",
    titre: "Pompage Solaire Photovoltaïque",
    categorie: "Agriculture",
    gouvernorat: "Gafsa",
    puissanceKwc: 50,
    description: "Extraction et distribution d'eau automatisée pour l'irrigation.",
    image: "/images/projets/pompage.jpg",
    statut: "publie",
  },
  {
    id: "tertiaire-mahdia",
    titre: "Toiture Solaire Tertiaire",
    categorie: "Off-Grid",
    gouvernorat: "Mahdia",
    puissanceKwc: 5.5,
    description:
      "Système autonome d'alimentation électrique d'une habitation par panneaux solaires photovoltaïques Off-Grid.",
    image: "/images/projets/installation-off-grid.jpg",
    statut: "publie",
  },
  {
    id: "centrale-mecano",
    titre: "Centrale Solaire Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Zaghouan",
    puissanceKwc: 165,
    description:
      "Réalisation et accompagnement des projets de centrales photovoltaïques sous le régime d'autorisation, de l'étude à la mise en service.",
    image: "/images/projets/centrale.jpg",
    statut: "publie",
  },
  {
    id: "centrale-palma",
    titre: "Centrale Photovoltaïque",
    categorie: "Centrale",
    gouvernorat: "Gafsa",
    puissanceKwc: 504,
    description:
      "Réalisation et accompagnement des projets de centrales photovoltaïques sous le régime d'autorisation, de l'étude à la mise en service.",
    image: "/images/projets/centrale.jpg",
    statut: "publie",
  },
  {
    // Exemple de brouillon (projet en cours de rédaction, non visible sur le site)
    id: "pompage-kairouan",
    titre: "Pompage Solaire pour Oliveraie",
    categorie: "Agriculture",
    gouvernorat: "Kairouan",
    puissanceKwc: 22,
    description: "Variateur INVT GD100-PV et champ de 40 modules pour l'irrigation d'une oliveraie de 15 hectares.",
    image: "/images/projets/pompage.jpg",
    statut: "brouillon",
  },
];
