/* ------------------------------------------------------------------
   Règles d'une demande d'ÉTUDE envoyée depuis le formulaire /etude du site public.

   Vérifiées par l'admin (route /api/site/etudes) : c'est la seule vérification
   qui compte, car tout ce qui vient d'Internet peut être modifié.
   Mêmes règles que le formulaire du site (sun-solution : src/app/etude/validation.ts),
   avec en plus : les choix des listes doivent être de vrais choix, et une longueur maximum.

   Le site envoie les RÉPONSES BRUTES (mêmes noms de champs que son formulaire : tel, aPuissance…).
   L'admin vérifie seulement les champs du projet choisi (les réponses d'un autre projet,
   remplies avant de changer d'avis, sont ignorées), puis rédige lui-même les lignes
   « libellé : valeur » des étapes 2 et 3 affichées dans la fiche.

   Elle indique aussi quels champs de FICHIERS sont attendus pour ce projet
   (les fichiers eux-mêmes sont vérifiés dans src/lib/documentsEtude.ts).
------------------------------------------------------------------ */
import type { InfoLigne, TypeClient, TypeProjet } from "@/types";
import { estEmailValide } from "./validationCompte";
import { ADRESSE_MAX, NOM_MAX, erreurTelephone, texte } from "./validationMessage";

const TEXTE_MAX = 200; // longueur d'une réponse libre (puissance, site, distance…)
const MATRICULE_MAX = 50;

// Messages courts, comme sur le site : le message s'affiche sous son champ
const OBLIGATOIRE = "Ce champ est obligatoire.";
const CHOISIR = "Choisissez une option.";

// Le choix des listes qui demande une précision
const AUTRE = "Autre à spécifier";

/* ---------- Les choix des listes (identiques au formulaire du site) ---------- */
const SECTEURS = ["Industrie", "Hôtel", AUTRE];
const HORAIRES = [
  "De jour (6h - 18h)",
  "De nuit (18h - 6h)",
  "En continu (24h/24h)",
  "Horaires variables selon la saison",
];
const TYPES_SURFACE = [
  "Toiture plate (terrasse)",
  "Toiture inclinée (charpente)",
  "Terrain au sol (parking, champ)",
  "Ombrière de parking",
];
const ESPACES_MODULES = ["Au sol", "Sur toiture", AUTRE];
const TOITURES = ["Béton", "Auvent", "Charpente", AUTRE];
const TYPES_CULTURE = [
  "Blé dur", "Blé tendre", "Orge", "Avoine", "Triticale", "Oliviers", "Amandiers",
  "Agrumes : oranges, citrons, mandarines", "Pommiers, poiriers et pêches", "Abricotiers et pruniers",
  "Figuiers", "Pistachiers", "Vignes", "Tomates", "Pommes de terre", "Oignons", "Piments et poivrons",
  "Courgettes", "Concombres", "Carottes", "Navets", "Laitues et salades", "Choux", "Aubergines",
  "Artichauts", "Melons et pastèques", "Luzerne", "Bersim (trèfle d'Alexandrie)", "Sulla", "Ray-grass",
  "Maïs fourrager", "Sorgho fourrager", "Avoine fourragère", "Fèves", "Pois chiches", "Lentilles",
  "Pois secs", "Haricots secs", "Dattes", "Fourrages irrigués",
  "Grenadiers et autres arbres fruitiers adaptés aux oasis", "Fraises", "Raisin", "Tournesol", AUTRE,
];
// Choix « valeur envoyée » → « texte affiché dans la fiche »
const OUI_NON: Record<string, string> = { oui: "Oui", non: "Non" };
const STRUCTURES: Record<string, string> = {
  "un étage": "Un étage",
  "deux étages": "Deux étages",
  "trois étages": "Trois étages",
};
const SOURCES: Record<string, string> = { puits: "Puits", forage: "Forage" };
const BESOINS: Record<string, string> = { saisonnier: "Saisonnier", annuel: "Annuel" };

/** Une demande d'étude vérifiée, prête à être enregistrée. */
export type DonneesDemandeEtude = {
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  typeClient: TypeClient;
  matricule: string | null; // raison sociale seulement
  typeProjet: TypeProjet;
  etape2: InfoLigne[]; // « Détails du projet »
  etape3: InfoLigne[]; // « Dimensions de l'installation »
};

/** Erreurs par champ, avec les noms de champs du SITE (tel, aPuissance…). Vide = tout est bon. */
export type ErreursDemandeEtude = Record<string, string>;

/**
 * Vérifie la demande reçue.
 * Renvoie les données prêtes à enregistrer, les erreurs (un message par champ refusé),
 * et les champs de fichiers attendus pour ce projet (chacun avec au moins un fichier).
 */
export function verifierDemandeEtude(recu: unknown): {
  donnees: DonneesDemandeEtude;
  erreurs: ErreursDemandeEtude;
  fichiersAttendus: string[]; // ex. ["btCompteurFile", "btDisjoncteurFile"]
} {
  const r = (recu ?? {}) as Record<string, unknown>;
  const erreurs: ErreursDemandeEtude = {};

  // --- Petites aides (même idée que sur le site) ---
  // Réponse libre obligatoire : renvoie le texte nettoyé
  const libre = (champ: string, message = OBLIGATOIRE, max = TEXTE_MAX) => {
    const valeur = texte(r[champ]);
    if (valeur === "") erreurs[champ] = message;
    else if (valeur.length > max) erreurs[champ] = `${max} caractères maximum.`;
    return valeur;
  };
  // Choix dans une liste : la valeur doit être l'un des choix proposés
  const choix = (champ: string, choixPossibles: string[]) => {
    const valeur = texte(r[champ]);
    if (!choixPossibles.includes(valeur)) erreurs[champ] = CHOISIR;
    return valeur;
  };
  // Choix « valeur → texte affiché » (oui/non, puits/forage…) : renvoie le texte affiché
  const choixAffiche = (champ: string, choixPossibles: Record<string, string>) => {
    const valeur = texte(r[champ]);
    if (!(valeur in choixPossibles)) erreurs[champ] = CHOISIR;
    return choixPossibles[valeur] ?? "";
  };
  // Liste avec « Autre à spécifier » : renvoie le choix, ou la précision si « Autre »
  const choixOuPrecision = (champ: string, choixPossibles: string[], champPrecision: string, message: string) => {
    const valeur = choix(champ, choixPossibles);
    if (valeur !== AUTRE) return valeur;
    return libre(champPrecision, message);
  };

  // ============ ÉTAPE 1 : le client ============
  const nom = libre("nom", "Indiquez votre nom.", NOM_MAX);
  // Le nom est repris dans le sujet de l'e-mail de notification : une seule ligne
  if (!erreurs.nom && /[\r\n]/.test(nom)) erreurs.nom = "Le nom doit tenir sur une ligne.";

  const telephone = texte(r.tel);
  const erreurTel = erreurTelephone(telephone);
  if (erreurTel) erreurs.tel = erreurTel;

  const email = texte(r.email).toLowerCase();
  if (email === "") erreurs.email = "Indiquez votre adresse e-mail.";
  else if (!estEmailValide(email)) erreurs.email = "Adresse e-mail invalide.";

  const adresse = libre("adresse", "Indiquez votre adresse.", ADRESSE_MAX);

  const typeClient: TypeClient = r.clientType === "morale" ? "morale" : "physique";
  if (r.clientType !== "physique" && r.clientType !== "morale") erreurs.clientType = CHOISIR;
  const matricule = typeClient === "morale" ? libre("matricule", "Indiquez la matricule fiscale.", MATRICULE_MAX) : null;

  const typeProjet = choix("projectType", ["autorisation", "autoproduction", "pompage"]) as TypeProjet;

  // ============ ÉTAPE 2 : les détails du projet ============
  const etape2: InfoLigne[] = [];
  const ligne2 = (label: string, valeur: string) => etape2.push({ label, valeur });

  // Moyenne tension : seulement pour une raison sociale (une personne physique est toujours en basse tension)
  const moyenneTension = typeProjet === "autoproduction" && typeClient === "morale" && r.tensionType === "mt";

  if (typeProjet === "autorisation") {
    ligne2("Puissance", libre("aPuissance"));
    ligne2("Surface", libre("aSurface"));
    ligne2("Site d'implantation", libre("aSite"));
  }

  if (typeProjet === "autoproduction") {
    if (typeClient === "morale" && r.tensionType !== "bt" && r.tensionType !== "mt") erreurs.tensionType = CHOISIR;
    ligne2("Type de tension", moyenneTension ? "Moyenne tension" : "Basse tension");
    ligne2("Site d'implantation", libre("pSite"));
    ligne2("Référence STEG", libre("pReference"));

    if (moyenneTension) {
      ligne2(
        "Secteur d'activité",
        choixOuPrecision("mtSecteur", SECTEURS, "mtSecteurSpecified", "Précisez votre secteur d'activité."),
      );
      ligne2("Consommation annuelle", libre("mtConso"));
      ligne2("Courbe de charge disponible", choixAffiche("courbeCharge", OUI_NON));
      ligne2("Puissance souscrite", libre("mtPuissance"));
      ligne2("Horaire de fonctionnement", choix("mtHoraire", HORAIRES));
      ligne2("Type de surface", choix("mtTypeSuperficie", TYPES_SURFACE));
      ligne2("Superficie de toiture", libre("mtSuperficieToiture"));
      ligne2("Superficie de terrain", libre("mtSuperficieTerrain"));
    }
  }

  if (typeProjet === "pompage") {
    ligne2("Puissance de la moto-pompe", libre("pPuissanceMoteur"));
    ligne2("Niveau de l'eau (HMT)", libre("pWaterLevel"));
    ligne2("Site d'implantation", libre("pSiteImplantation"));
    ligne2(
      "Espace pour la fixation des modules",
      choixOuPrecision(
        "pEspaceModules",
        ESPACES_MODULES,
        "pEspaceModulesSpecifier",
        "Précisez l'espace pour la fixation des modules.",
      ),
    );
    ligne2(
      "Type de culture",
      choixOuPrecision("pTypesCulture", TYPES_CULTURE, "pTypesCultureSpecifier", "Précisez votre type de culture."),
    );
  }

  // ============ ÉTAPE 3 : les dimensions ============
  const etape3: InfoLigne[] = [];
  const ligne3 = (label: string, valeur: string) => etape3.push({ label, valeur });

  if (typeProjet === "pompage") {
    ligne3("Distance champ PV ↔ local moto-pompe", libre("distance_pv_motopompe"));
    ligne3("Local moto-pompe disponible", choixAffiche("localPump", OUI_NON));
    ligne3("Type de source", choixAffiche("typeSpring", SOURCES));
    ligne3("Besoin", choixAffiche("pumpingNeed", BESOINS));
  } else {
    ligne3("Distance champ PV (structure) ↔ onduleur", libre("d_pv_onduleur"));
    ligne3("Distance onduleur ↔ compteur STEG", libre("d_onduleur_compteur"));
    ligne3("Distance champ PV (structure) ↔ regard", libre("d_pv_regard"));
    ligne3(
      "Type de toiture",
      choixOuPrecision("roofType", TOITURES, "roofTypeSpecified", "Précisez votre type de toiture."),
    );
  }

  // Type de structure (tous les projets) : « Trois étages » seulement en pompage ou en moyenne tension
  const structure = choixAffiche("structureType", STRUCTURES);
  if (!erreurs.structureType && r.structureType === "trois étages" && typeProjet !== "pompage" && !moyenneTension) {
    erreurs.structureType = CHOISIR;
  }
  ligne3("Type de structure", structure);

  // ============ Les fichiers attendus (mêmes règles que le site) ============
  const fichiersAttendus: string[] = [];
  if (typeProjet === "autorisation") fichiersAttendus.push("aTitreFile", "aStegFile", "aAgriFile");
  if (typeProjet === "autoproduction" && !moyenneTension) fichiersAttendus.push("btCompteurFile", "btDisjoncteurFile");
  if (moyenneTension) {
    fichiersAttendus.push("mtFacturesFiles");
    if (r.courbeCharge === "oui") fichiersAttendus.push("mtCourbeFile"); // seulement si la courbe existe
  }
  // Pompage : aucun fichier

  return {
    donnees: { nom, telephone, email, adresse, typeClient, matricule, typeProjet, etape2, etape3 },
    erreurs,
    fichiersAttendus,
  };
}
