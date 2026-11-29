import type { Nouveaute } from "@/types";
import { produits } from "./equipements";

/* Nouveautés fictives — reprises de la section « À la Une » du site
   (src/components/sections/NewsSection.tsx), avec les liens corrigés. */

export const nouveautes: Nouveaute[] = [
  {
    id: "jonsol-550",
    badge: "Nouveauté Produit",
    titre: "Maximisez votre production avec les modules JONSOL 550W",
    description:
      "Découvrez la nouvelle génération de panneaux monocristallins à technologie Half-Cut. Rendement exceptionnel, même par faible ensoleillement.",
    image: "/images/new1.jpg",
    boutonTexte: "Voir la fiche technique",
    lien: "/fiches-techniques/fiche technique Jonsol.pdf",
    datePublication: "2026-09-15",
    statut: "publie",
    ordre: 1,
  },
  {
    id: "simulateur",
    badge: "Outil Gratuit",
    titre: "Calculez vos besoins en panneaux solaires en 2 clics",
    description:
      "Utilisez notre nouveau simulateur interactif pour estimer le nombre exact de panneaux et la puissance crête (kWc) nécessaire à votre projet.",
    image: "/images/new2.jpg",
    boutonTexte: "Essayer le simulateur",
    lien: "/calculateurs/panneaux",
    datePublication: "2026-10-01",
    statut: "publie",
    ordre: 2,
  },
  {
    id: "huawei-m5",
    badge: "Technologie & Sécurité",
    titre: "Onduleurs Triphasés Huawei SUN2000 (12 à 25 kW)",
    description:
      "Optimisez vos installations commerciales grâce à la supervision intelligente à distance et la protection contre les arcs électriques.",
    image: "/images/new3.jpg",
    boutonTexte: "Télécharger la fiche PDF",
    lien: "/fiches-techniques/sun2000-12-15-17-20-25ktl-m5.pdf",
    datePublication: "2026-10-20",
    statut: "publie",
    ordre: 3,
  },
  {
    id: "demarches-steg",
    badge: "Service Client",
    titre: "Vos démarches d'autorisation et de raccordement simplifiées",
    description:
      "Sun Solution prend en charge l'intégralité de votre dossier technique et administratif du premier rendez-vous à la mise en service.",
    image: "/images/new4.jpg",
    boutonTexte: "Demander une étude gratuite",
    lien: "/devis",
    datePublication: "2026-11-05",
    statut: "publie",
    ordre: 4,
  },
  {
    id: "luna-batterie",
    badge: "Autonomie Énergétique",
    titre: "Stockez votre propre énergie avec la batterie LUNA2000",
    description:
      "Conservez votre surplus de production grâce à une technologie modulable au lithium LiFePO4 ultra-sécurisée.",
    image: "/images/new5.jpg",
    boutonTexte: "Consulter la fiche technique",
    lien: "/fiches-techniques/luna fiche technique.pdf",
    datePublication: "2026-11-18",
    statut: "publie",
    ordre: 5,
  },
  {
    // Exemple de brouillon (non visible sur le site)
    id: "pompage-invt",
    badge: "Agriculture",
    titre: "Pompage solaire : les variateurs INVT GD100-PV en stock",
    description:
      "Irriguez vos cultures sans gasoil ni facture STEG grâce au pompage solaire. Étude gratuite pour les agriculteurs.",
    image: "/images/projets/pompage.jpg",
    boutonTexte: "Voir les équipements",
    lien: "/equipements",
    datePublication: "2026-12-01",
    statut: "brouillon",
    ordre: 6,
  },
];

// Badges déjà utilisés (proposés en suggestion dans le formulaire)
export const BADGES_NOUVEAUTES = [...new Set(nouveautes.map((n) => n.badge))];

// Liens proposés en suggestion : pages du site + fiches techniques des produits
export const LIENS_SUGGERES = [
  { valeur: "/devis", label: "Page « Demander une étude gratuite »" },
  { valeur: "/equipements", label: "Page « Équipements »" },
  { valeur: "/projets", label: "Page « Projets »" },
  { valeur: "/#contact", label: "Formulaire de contact" },
  { valeur: "/calculateurs/panneaux", label: "Calculateur de panneaux" },
  { valeur: "/calculateurs/onduleur", label: "Calculateur d'onduleur" },
  { valeur: "/calculateurs/batterie", label: "Calculateur de batterie" },
  { valeur: "/calculateurs/variateur", label: "Calculateur de variateur" },
  ...produits
    .filter((p) => p.ficheTechnique)
    .map((p) => ({ valeur: p.ficheTechnique!, label: `Fiche technique — ${p.nom}` })),
];
