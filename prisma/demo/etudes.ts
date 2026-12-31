import { ORDRE_PROCEDURE } from "@/lib/statuts";
import type { Etude, EtudeStatut, InfoLigne } from "@/types";
import { MAINTENANT } from "./maintenant";

/* Demandes d'étude fictives (de juin à novembre 2026). */

// Auteur des notes et des changements de statut de démo
const AUTEUR_DEMO = "L'équipe Sun Solution";

/* ------------------------------------------------------------------
   1. Petites fonctions qui fabriquent les étapes 2 et 3 du formulaire
      selon le type de projet (mêmes libellés que le site /etude).
------------------------------------------------------------------ */

type Details = {
  etape2: InfoLigne[];
  etape3: InfoLigne[];
  documents: string[];
};

// Étape 3 commune à « Autorisation » et « Autoproduction »
function dimensions(toiture: string, structure: string): InfoLigne[] {
  return [
    { label: "Distance champ PV (structure) ↔ onduleur", valeur: "8 m" },
    { label: "Distance onduleur ↔ compteur STEG", valeur: "12 m" },
    { label: "Distance champ PV (structure) ↔ regard", valeur: "6 m" },
    { label: "Type de toiture", valeur: toiture },
    { label: "Type de structure", valeur: structure },
  ];
}

function autorisation(
  puissance: string,
  surface: string,
  site: string,
): Details {
  return {
    etape2: [
      { label: "Puissance", valeur: puissance },
      { label: "Surface", valeur: surface },
      { label: "Site d'implantation", valeur: site },
    ],
    etape3: dimensions("Terrain au sol", "Un étage"),
    documents: [
      "Titre foncier.pdf",
      "Étude préliminaire de raccordement STEG.pdf",
      "Accord du ministère de l'Agriculture.pdf",
    ],
  };
}

function autoproductionBT(
  site: string,
  reference: string,
  toiture = "Béton",
): Details {
  return {
    etape2: [
      { label: "Type de tension", valeur: "Basse tension" },
      { label: "Site d'implantation", valeur: site },
      { label: "Référence STEG", valeur: reference },
    ],
    etape3: dimensions(toiture, "Un étage"),
    documents: ["Photo du compteur.jpg", "Photo du disjoncteur.jpg"],
  };
}

function autoproductionMT(
  site: string,
  reference: string,
  secteur: string,
  conso: string,
): Details {
  return {
    etape2: [
      { label: "Type de tension", valeur: "Moyenne tension" },
      { label: "Site d'implantation", valeur: site },
      { label: "Référence STEG", valeur: reference },
      { label: "Secteur d'activité", valeur: secteur },
      { label: "Consommation annuelle", valeur: conso },
      { label: "Courbe de charge disponible", valeur: "Oui" },
      { label: "Puissance souscrite", valeur: "400 kVA" },
      { label: "Horaire de fonctionnement", valeur: "De jour (6h - 18h)" },
      { label: "Type de surface", valeur: "Toiture plate (terrasse)" },
      { label: "Superficie de toiture", valeur: "1 800 m²" },
    ],
    etape3: dimensions("Béton", "Deux étages"),
    documents: ["12 dernières factures STEG.pdf", "Courbe de charge.xlsx"],
  };
}

function pompage(
  puissance: string,
  hmt: string,
  site: string,
  culture: string,
  source: string,
): Details {
  return {
    etape2: [
      { label: "Puissance de la moto-pompe", valeur: puissance },
      { label: "Niveau de l'eau (HMT)", valeur: hmt },
      { label: "Site d'implantation", valeur: site },
      { label: "Espace pour la fixation des modules", valeur: "Au sol" },
      { label: "Type de culture", valeur: culture },
    ],
    etape3: [
      { label: "Distance champ PV ↔ local moto-pompe", valeur: "15 m" },
      { label: "Local moto-pompe disponible", valeur: "Oui" },
      { label: "Type de source", valeur: source },
      { label: "Besoin", valeur: "Annuel" },
    ],
    documents: [],
  };
}

/* ------------------------------------------------------------------
   2. Historique fictif : toutes les étapes de la procédure jusqu'au
      statut actuel, espacées de 3 jours (sans dépasser aujourd'hui).
------------------------------------------------------------------ */
function historiqueFictif(statut: EtudeStatut, dateCreation: string) {
  const etapes =
    statut === "perdu"
      ? [...ORDRE_PROCEDURE.slice(0, 4), "perdu" as const] // perdu après l'envoi de l'étude
      : ORDRE_PROCEDURE.slice(0, ORDRE_PROCEDURE.indexOf(statut) + 1);

  return etapes.map((s, i) => {
    const date = new Date(
      new Date(dateCreation).getTime() + i * 3 * 24 * 3_600_000,
    );
    return {
      statut: s,
      date: (date > MAINTENANT ? MAINTENANT : date).toISOString(),
      // « nouveau » = demande arrivée du site : pas d'auteur
      auteur: s === "nouveau" ? null : AUTEUR_DEMO,
    };
  });
}

/* ------------------------------------------------------------------
   3. Les demandes
------------------------------------------------------------------ */

// Une étude de démo : ses documents sont de simples noms (fichiers fictifs, sans vrai fichier)
export type EtudeDemo = Omit<Etude, "documents"> & { documents: string[] };

// Champs saisis à la main ; historique, notes et devis sont complétés plus bas
type EtudeSaisie = Omit<EtudeDemo, "historique" | "notes" | "devis"> &
  Partial<Pick<Etude, "notes" | "devis">>;

const saisies: EtudeSaisie[] = [
  // ----- Novembre -----
  {
    id: "16",
    reference: "ET-2026-016",
    nom: "Sami Ben Ali",
    telephone: "+216 22 345 678",
    email: "sami.benali@gmail.com",
    adresse: "Ariana",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "nouveau",
    dateCreation: "2026-11-29T09:12:00+01:00",
    ...autoproductionBT("Cité Ennasr 2, Ariana", "STEG-210 458 963"),
  },
  {
    id: "15",
    reference: "ET-2026-015",
    nom: "Société Agri Kairouan",
    telephone: "+216 77 210 450",
    email: "contact@agrikairouan.tn",
    adresse: "Kairouan",
    typeClient: "morale",
    matricule: "1456789/B/M/000",
    typeProjet: "pompage",
    statut: "nouveau",
    dateCreation: "2026-11-28T15:40:00+01:00",
    ...pompage(
      "25 HP",
      "80 m",
      "Route de Sbikha, Kairouan",
      "Oliviers",
      "Forage",
    ),
  },
  {
    id: "14",
    reference: "ET-2026-014",
    nom: "Leila Trabelsi",
    telephone: "+216 98 112 233",
    email: "leila.trabelsi@yahoo.fr",
    adresse: "La Marsa",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "nouveau",
    dateCreation: "2026-11-27T11:05:00+01:00",
    ...autoproductionBT(
      "Rue de Carthage, La Marsa",
      "STEG-110 302 744",
      "Auvent",
    ),
  },
  {
    id: "13",
    reference: "ET-2026-013",
    nom: "Hôtel Les Dunes",
    telephone: "+216 75 640 120",
    email: "direction@hotellesdunes.tn",
    adresse: "Djerba",
    typeClient: "morale",
    matricule: "1322456/A/M/000",
    typeProjet: "autorisation",
    statut: "nouveau",
    dateCreation: "2026-11-25T10:30:00+01:00",
    ...autorisation("500 kWc", "6 000 m²", "Zone touristique, Djerba Midoun"),
  },
  {
    id: "12",
    reference: "ET-2026-012",
    nom: "Mohamed Gharbi",
    telephone: "+216 55 908 765",
    email: "m.gharbi@gmail.com",
    adresse: "Sfax",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "contacte",
    dateCreation: "2026-11-18T16:20:00+01:00",
    ...autoproductionBT("Route de Tunis km 5, Sfax", "STEG-410 887 120"),
    notes: [
      {
        id: "n1",
        texte:
          "Client joint par téléphone, disponible pour une visite le samedi matin.",
        date: "2026-11-20T10:00:00+01:00",
        auteur: AUTEUR_DEMO,
      },
    ],
  },

  // ----- Octobre -----
  {
    id: "11",
    reference: "ET-2026-011",
    nom: "Ferme El Amel",
    telephone: "+216 76 330 908",
    email: "fermeelamel@gmail.com",
    adresse: "Gafsa",
    typeClient: "morale",
    matricule: "1599870/C/A/000",
    typeProjet: "pompage",
    statut: "visite_planifiee",
    dateCreation: "2026-10-28T09:00:00+01:00",
    visiteTechnique: "2026-12-02T09:30:00+01:00",
    ...pompage("15 HP", "45 m", "El Guettar, Gafsa", "Dattes", "Puits"),
  },
  {
    id: "10",
    reference: "ET-2026-010",
    nom: "Nadia Bouazizi",
    telephone: "+216 23 456 111",
    email: "nadia.bouazizi@outlook.com",
    adresse: "Sousse",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "etude_envoyee",
    dateCreation: "2026-10-15T14:45:00+01:00",
    visiteTechnique: "2026-10-23T10:00:00+01:00",
    ...autoproductionBT("Sahloul 4, Sousse", "STEG-320 114 502"),
    devis: [
      {
        id: "l1",
        designation: "JONSOL 550 Wc",
        quantite: 8,
        prixUnitaire: 420,
      },
      {
        id: "l2",
        designation: "Huawei SUN2000 (3 kW)",
        quantite: 1,
        prixUnitaire: 3200,
      },
      {
        id: "l3",
        designation: "Structure aluminium + câblage",
        quantite: 1,
        prixUnitaire: 1350,
      },
      {
        id: "l4",
        designation: "Installation et mise en service",
        quantite: 1,
        prixUnitaire: 900,
      },
    ],
    notes: [
      {
        id: "n1",
        texte: "Devis envoyé par e-mail. Relancer le 05/11 si pas de réponse.",
        date: "2026-10-24T15:00:00+01:00",
        auteur: AUTEUR_DEMO,
      },
    ],
  },
  {
    id: "9",
    reference: "ET-2026-009",
    nom: "Clinique Ennour",
    telephone: "+216 73 221 900",
    email: "admin@cliniqueennour.tn",
    adresse: "Monastir",
    typeClient: "morale",
    matricule: "1288003/D/M/000",
    typeProjet: "autoproduction",
    statut: "perdu",
    dateCreation: "2026-10-03T08:30:00+01:00",
    ...autoproductionMT(
      "Avenue Habib Bourguiba, Monastir",
      "STEG-MT-77 120",
      "Autre : santé",
      "380 000 kWh/an",
    ),
    notes: [
      {
        id: "n1",
        texte: "Le client a choisi un concurrent (prix).",
        date: "2026-10-20T11:00:00+01:00",
        auteur: AUTEUR_DEMO,
      },
    ],
  },

  // ----- Septembre -----
  {
    id: "8",
    reference: "ET-2026-008",
    nom: "Karim Jlassi",
    telephone: "+216 50 777 432",
    email: "karim.jlassi@gmail.com",
    adresse: "Nabeul",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "demarches",
    dateCreation: "2026-09-24T17:10:00+01:00",
    ...autoproductionBT("Cité El Mahdi, Nabeul", "STEG-510 336 981"),
  },
  {
    id: "7",
    reference: "ET-2026-007",
    nom: "SARL Solaire Sud",
    telephone: "+216 74 500 600",
    email: "contact@solairesud.tn",
    adresse: "Sidi Bouzid",
    typeClient: "morale",
    matricule: "1500321/A/M/000",
    typeProjet: "autorisation",
    statut: "demarches",
    dateCreation: "2026-09-12T10:00:00+01:00",
    ...autorisation("1 MWc", "15 000 m²", "Route de Gafsa, Sidi Bouzid"),
  },
  {
    id: "6",
    reference: "ET-2026-006",
    nom: "Amine Hammami",
    telephone: "+216 97 654 321",
    email: "amine.hammami@gmail.com",
    adresse: "Zaghouan",
    typeClient: "physique",
    typeProjet: "pompage",
    statut: "installation",
    dateCreation: "2026-09-05T12:00:00+01:00",
    ...pompage("7,5 HP", "30 m", "Bir Mcherga, Zaghouan", "Tomates", "Puits"),
  },

  // ----- Août -----
  {
    id: "5",
    reference: "ET-2026-005",
    nom: "Imen Saidi",
    telephone: "+216 21 333 444",
    email: "imen.saidi@gmail.com",
    adresse: "Tunis",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "mise_en_service",
    dateCreation: "2026-08-20T09:30:00+01:00",
    ...autoproductionBT("El Menzah 6, Tunis", "STEG-100 554 210"),
  },
  {
    id: "4",
    reference: "ET-2026-004",
    nom: "Groupement Oliviers Sfax",
    telephone: "+216 74 880 112",
    email: "gos.sfax@gmail.com",
    adresse: "Sfax",
    typeClient: "morale",
    matricule: "1400222/B/A/000",
    typeProjet: "pompage",
    statut: "gagne",
    dateCreation: "2026-08-06T11:15:00+01:00",
    ...pompage("40 HP", "120 m", "Agareb, Sfax", "Oliviers", "Forage"),
  },

  // ----- Juillet -----
  {
    id: "3",
    reference: "ET-2026-003",
    nom: "Youssef Mejri",
    telephone: "+216 52 101 202",
    email: "youssef.mejri@gmail.com",
    adresse: "Mahdia",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "gagne",
    dateCreation: "2026-07-22T15:00:00+01:00",
    ...autoproductionBT("Hiboun, Mahdia", "STEG-610 778 003", "Charpente"),
  },
  {
    id: "2",
    reference: "ET-2026-002",
    nom: "Usine Textile Ksibet",
    telephone: "+216 73 456 789",
    email: "direction@textileksibet.tn",
    adresse: "Monastir",
    typeClient: "morale",
    matricule: "1100456/A/M/000",
    typeProjet: "autorisation",
    statut: "perdu",
    dateCreation: "2026-07-08T10:45:00+01:00",
    ...autorisation(
      "250 kWc",
      "3 000 m²",
      "Zone industrielle, Ksibet El Mediouni",
    ),
  },

  // ----- Juin -----
  {
    id: "1",
    reference: "ET-2026-001",
    nom: "Rania Khelifi",
    telephone: "+216 29 888 777",
    email: "rania.khelifi@gmail.com",
    adresse: "Ben Arous",
    typeClient: "physique",
    typeProjet: "autoproduction",
    statut: "gagne",
    dateCreation: "2026-06-14T09:20:00+01:00",
    ...autoproductionBT("Mégrine Coteaux, Ben Arous", "STEG-130 991 456"),
  },
];

/* Devis fictif d'une étude avancée (selon le type de projet) */
function devisFictif(typeProjet: Etude["typeProjet"]): Etude["devis"] {
  const lignes: [string, number, number][] =
    typeProjet === "pompage"
      ? [
          ["JONSOL 550 Wc", 12, 420],
          ["INVT GD100-PV (10 HP)", 1, 2800],
          ["Structure au sol + câblage", 1, 1600],
          ["Installation et mise en service", 1, 1100],
        ]
      : typeProjet === "autorisation"
        ? [
            ["JONSOL 550 Wc", 1800, 390],
            ["Huawei SUN2000 (50 kW)", 18, 9800],
            ["Dossier d'autorisation STEG", 1, 15000],
            ["Installation et mise en service", 1, 120000],
          ]
        : [
            ["JONSOL 550 Wc", 10, 420],
            ["Huawei SUN2000 (4 kW)", 1, 3500],
            ["Structure aluminium + câblage", 1, 1400],
            ["Installation et mise en service", 1, 900],
          ];
  return lignes.map(([designation, quantite, prixUnitaire], i) => ({
    id: `l${i + 1}`,
    designation,
    quantite,
    prixUnitaire,
  }));
}

// Ajout des champs calculés : historique, et listes vides par défaut.
// Une étude qui a dépassé l'étape « Étude chiffrée envoyée » (ou perdue après l'envoi)
// a forcément eu une visite et un devis : on les complète s'ils n'ont pas été saisis.
export const etudes: EtudeDemo[] = saisies.map((e) => {
  const historique = historiqueFictif(e.statut, e.dateCreation);
  const etudeEnvoyee = historique.some((h) => h.statut === "etude_envoyee");
  // Date de la visite = date de l'étape « Visite planifiée » dans l'historique
  const dateVisite = historique.find((h) => h.statut === "visite_planifiee")?.date;
  return {
    notes: [],
    ...e,
    visiteTechnique: e.visiteTechnique ?? (etudeEnvoyee ? dateVisite : undefined),
    devis: e.devis ?? (etudeEnvoyee ? devisFictif(e.typeProjet) : []),
    historique,
  };
});
