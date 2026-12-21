import type { Calculateur, Produit } from "@/types";

/* Catalogue fictif — repris du fichier src/data/products.ts du site public. */

export const CATEGORIES = [
  "Modules solaires",
  "Onduleurs triphasés",
  "Gestion & Pilotage",
  "Boîtiers Intelligents",
  "Stockage & Batteries",
  "Variateurs solaires",
];

export const MARQUES = ["Jonsol", "Huawei", "Sungrow", "INVT"];

// Unités de puissance proposées dans le formulaire produit (Wc = watt-crête, HP = chevaux)
export const UNITES = ["Wc", "kW", "HP"];

// Badges déjà utilisés sur le site (proposés en suggestion dans le formulaire)
export const BADGES = [
  "Top Vente",
  "Résidentiel & Tertiaire",
  "Gestion d'Énergie",
  "Communication",
  "Stockage Énergétique",
];

export const CALCULATEUR_LABELS: Record<Calculateur, string> = {
  panneaux: "Calculateur de modules",
  onduleur: "Calculateur d'onduleur",
  batterie: "Calculateur de batterie",
  variateur: "Calculateur de variateur",
};

export const produits: Produit[] = [
  {
    id: "jonsol-550",
    nom: "JONSOL 550 Wc",
    categorie: "Modules solaires",
    marque: "Jonsol",
    description:
      "Le module solaire JONSOL JSM144-550 (série 182, technologie demi-cellules monocristallines) est un module photovoltaïque de haute puissance conçu pour les installations résidentielles et commerciales.",
    caracteristiques: [
      "Technologie Half-Cut Monocristallin",
      "Rendement élevé même par faible ensoleillement",
    ],
    image: "/images/equipements/jonsol.jpg",
    ficheTechnique: "/fiches-techniques/fiche technique Jonsol.pdf",
    badge: "Top Vente",
    calculateur: "panneaux",
    unitePuissance: "Wc",
    modeles: [{ nom: "JONSOL 550 Wc", puissance: 550, stock: 6 }],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 1,
  },
  {
    id: "huawei-sun2000-2-4-6",
    nom: "Onduleur Huawei SUN2000 (2-3-4-4.6)",
    categorie: "Onduleurs triphasés",
    marque: "Huawei",
    description:
      "La série Huawei SUN2000-2/3/4/5/6KTL-L1 est une gamme d'onduleurs solaires triphasés de raccordement au réseau pour les installations résidentielles et tertiaires.",
    caracteristiques: [
      "Sécurité active avec protection AFCI",
      "Rendement élevé et gestion intelligente",
    ],
    image: "/images/equipements/onduleur HWAWEI 2000-2KTL.L1.jpg",
    ficheTechnique: "/fiches-techniques/SUN2000-6KTL-L1.pdf",
    badge: "Résidentiel & Tertiaire",
    calculateur: "onduleur",
    unitePuissance: "kW",
    modeles: [
      { nom: "Huawei SUN2000 (2 kW)", puissance: 2, stock: 14 },
      { nom: "Huawei SUN2000 (3 kW)", puissance: 3, stock: 22 },
      { nom: "Huawei SUN2000 (4 kW)", puissance: 4, stock: 30 },
      { nom: "Huawei SUN2000 (4.6 kW)", puissance: 4.6, stock: 0 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 2,
  },
  {
    id: "huawei-sun2000-6-10",
    nom: "Onduleur Huawei SUN2000 (6-8-10)",
    categorie: "Onduleurs triphasés",
    marque: "Huawei",
    description:
      "La série Huawei SUN2000-3/4/5/6/8/10KTL-M1 est une gamme d'onduleurs solaires conçue pour les installations photovoltaïques résidentielles ou petites installations tertiaires.",
    caracteristiques: [
      "Rendement maximal élevé",
      "Protections contre les surtensions",
    ],
    image: "/images/equipements/onduleur HWAWEI 2000-2KTL.L1.jpg",
    ficheTechnique: "/fiches-techniques/SUN2000-6KTL-M1.pdf",
    badge: "Résidentiel & Tertiaire",
    calculateur: "onduleur",
    unitePuissance: "kW",
    modeles: [
      { nom: "Huawei SUN2000 (6 kW)", puissance: 6, stock: 12 },
      { nom: "Huawei SUN2000 (8 kW)", puissance: 8, stock: 18 },
      { nom: "Huawei SUN2000 (10 kW)", puissance: 10, stock: 15 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 3,
  },
  {
    id: "huawei-sun2000-12-25",
    nom: "Onduleur Huawei SUN2000 (12~25)",
    categorie: "Onduleurs triphasés",
    marque: "Huawei",
    description:
      "La série Huawei SUN2000-12~25KTL-M5 est une gamme d'onduleurs solaires conçue pour les installations solaires résidentielles de grande puissance, commerciales et industrielles.",
    caracteristiques: [
      "Supervision intelligente à distance",
      "Technologie MPPT pour optimiser la production",
    ],
    image: "/images/equipements/onduleur HWAWEI 2000-12ktl-m5.jpg",
    ficheTechnique: "/fiches-techniques/sun2000-12-15-17-20-25ktl-m5.pdf",
    badge: "Résidentiel & Tertiaire",
    calculateur: "onduleur",
    unitePuissance: "kW",
    modeles: [
      { nom: "Huawei SUN2000 (12 kW)", puissance: 12, stock: 18 },
      { nom: "Huawei SUN2000 (15 kW)", puissance: 15, stock: 22 },
      { nom: "Huawei SUN2000 (17 kW)", puissance: 17, stock: 25 },
      { nom: "Huawei SUN2000 (20 kW)", puissance: 20, stock: 14 },
      { nom: "Huawei SUN2000 (25 kW)", puissance: 25, stock: 16 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 4,
  },
  {
    id: "huawei-sun2000-30-40",
    nom: "Onduleur Huawei SUN2000 (30-40)",
    categorie: "Onduleurs triphasés",
    marque: "Huawei",
    description:
      "La gamme Huawei SUN2000 (30–40 kW) regroupe des onduleurs triphasés adaptés aux installations photovoltaïques de moyenne et grande puissance, notamment dans les secteurs commercial et industriel.",
    caracteristiques: ["Sécurité renforcée", "Conception robuste"],
    image: "/images/equipements/onduleur HWAWEI 2000-30ktl-m3.jpg",
    ficheTechnique: "/fiches-techniques/SUN2000-30-40-50KTL.pdf",
    badge: "Résidentiel & Tertiaire",
    calculateur: "onduleur",
    unitePuissance: "kW",
    modeles: [
      { nom: "Huawei SUN2000 (30 kW)", puissance: 30, stock: 12 },
      { nom: "Huawei SUN2000 (40 kW)", puissance: 40, stock: 11 },
      { nom: "Huawei SUN2000 (50 kW)", puissance: 50, stock: 0 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "masque", // exemple de produit masqué sur le site
    ordre: 5,
  },
  {
    id: "sungrow-emu-200a",
    nom: "EMU 200A (Energy Management Unit)",
    categorie: "Gestion & Pilotage",
    marque: "Sungrow",
    description:
      "Sungrow EMU200A est une unité de gestion de l'énergie (Energy Management Unit) conçue par Sungrow pour les centrales photovoltaïques commerciales et de grande envergure.",
    caracteristiques: [
      "Régulation et contrôle avancés du réseau",
      "Optimisé pour centrales commerciales et grands parcs",
    ],
    image: "/images/equipements/EMU200A.jpg",
    ficheTechnique: "/fiches-techniques/EMU200A.pdf",
    badge: "Gestion d'Énergie",
    unitePuissance: "kW",
    modeles: [],
    stock: 12,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 6,
  },
  {
    id: "com-100e",
    nom: "COM 100E (Boîtier de communication)",
    categorie: "Boîtiers Intelligents",
    marque: "Sungrow",
    description:
      "Le COM100E de Sungrow est un boîtier de communication intelligent conçu pour la supervision, la collecte de données et la gestion à distance des centrales solaires photovoltaïques.",
    caracteristiques: [
      "Supervision et suivi en temps réel",
      "Collecte de données et diagnostic à distance",
    ],
    image: "/images/equipements/com.jpg",
    ficheTechnique: "/fiches-techniques/Datasheet COM100E.pdf",
    badge: "Communication",
    unitePuissance: "kW",
    modeles: [],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 7,
  },
  {
    id: "huawei-luna2000",
    nom: "Huawei LUNA2000",
    categorie: "Stockage & Batteries",
    marque: "Huawei",
    description:
      "La batterie Huawei LUNA2000 est un système de stockage d'énergie modulaire au lithium-fer-phosphate (LiFePO4) conçu pour les installations photovoltaïques résidentielles et commerciales.",
    caracteristiques: [
      "Technologie LiFePO4 sécurisée",
      "Architecture modulaire évolutive",
    ],
    image: "/images/equipements/batterie Huawei LUNA2000.jpg",
    ficheTechnique: "/fiches-techniques/luna fiche technique.pdf",
    badge: "Stockage Énergétique",
    calculateur: "batterie",
    unitePuissance: "kW",
    modeles: [
      { nom: "Huawei LUNA2000 (5 kW)", puissance: 5, stock: 20 },
      { nom: "Huawei LUNA2000 (10 kW)", puissance: 10, stock: 15 },
      { nom: "Huawei LUNA2000 (15 kW)", puissance: 15, stock: 9 },
      { nom: "Huawei LUNA2000 (20 kW)", puissance: 20, stock: 13 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 8,
  },
  {
    id: "gd100-pv-2-50",
    nom: "INVT GD100-PV (2~50 HP)",
    categorie: "Variateurs solaires",
    marque: "INVT",
    description:
      "La gamme INVT GD100-PV propose des variateurs dédiés au pompage solaire, optimisant l'énergie photovoltaïque et garantissant un fonctionnement fiable des motopompes.",
    caracteristiques: [
      "Technologie MPPT : optimisation de l'énergie solaire jusqu'à 99 %",
      "Démarrage automatique : fonctionnement adapté à l'ensoleillement disponible",
    ],
    image: "/images/equipements/invt GD100-PV.jpg",
    ficheTechnique: "/fiches-techniques/VARIATEUR VF DATASHEET.pdf",
    badge: "Top Vente",
    calculateur: "variateur",
    unitePuissance: "HP",
    modeles: [
      { nom: "INVT GD100-PV (5 HP)", puissance: 5, stock: 12 },
      { nom: "INVT GD100-PV (7.5 HP)", puissance: 7.5, stock: 15 },
      { nom: "INVT GD100-PV (10 HP)", puissance: 10, stock: 18 },
      { nom: "INVT GD100-PV (15 HP)", puissance: 15, stock: 20 },
      { nom: "INVT GD100-PV (20 HP)", puissance: 20, stock: 14 },
      { nom: "INVT GD100-PV (25 HP)", puissance: 25, stock: 11 },
      { nom: "INVT GD100-PV (30 HP)", puissance: 30, stock: 16 },
      { nom: "INVT GD100-PV (35 HP)", puissance: 35, stock: 12 },
      { nom: "INVT GD100-PV (40 HP)", puissance: 40, stock: 11 },
      { nom: "INVT GD100-PV (45 HP)", puissance: 45, stock: 4 },
    ],
    stock: 0,
    seuilAlerte: 10,
    visibilite: "en_ligne",
    ordre: 9,
  },
];
