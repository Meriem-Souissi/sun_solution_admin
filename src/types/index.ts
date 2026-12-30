/* ------------------------------------------------------------------
   Types partagés de l'espace admin.
   Les types métier détaillés (Etude, Message, Produit…) seront
   complétés section par section aux étapes suivantes.
------------------------------------------------------------------ */

/** Tonalité visuelle d'une pastille de statut. */
export type Tone =
  | "neutral"
  | "info"
  | "forest"
  | "gold"
  | "success"
  | "danger";

/** Demandes d'étude — suit la « procédure » du site. */
export type EtudeStatut =
  | "nouveau"
  | "contacte"
  | "visite_planifiee"
  | "etude_envoyee"
  | "demarches"
  | "installation"
  | "mise_en_service"
  | "gagne"
  | "perdu";

/** Messages du formulaire de contact. */
export type MessageStatut = "non_lu" | "lu" | "traite" | "archive";

/** Demandes de devis envoyées depuis le panier. */
export type DevisPanierStatut =
  | "nouvelle"
  | "devis_envoye"
  | "confirmee"
  | "livree"
  | "annulee";

/** Demande panier : livrée à l'adresse du client, ou retirée à l'atelier. */
export type Reception = "livraison" | "retrait";

/** Nouveautés, projets. */
export type PublicationStatut = "brouillon" | "publie";

/** Produits du catalogue. */
export type VisibiliteStatut = "en_ligne" | "masque";

/* ---------------- Demandes clients ---------------- */

export type TypeClient = "physique" | "morale";
export type TypeProjet = "autorisation" | "autoproduction" | "pompage";

/** Une information affichée sous la forme « libellé : valeur ». */
export type InfoLigne = { label: string; valeur: string };

/** Une ligne de devis (le prix n'est saisi que dans l'admin). */
export type LigneDevis = {
  id: string;
  designation: string; // produit du catalogue ou prestation libre
  quantite: number;
  prixUnitaire: number; // en DT, hors taxes
};

/** Note interne de l'équipe (auteur = nom de l'admin qui l'a écrite). */
export type NoteInterne = {
  id: string;
  texte: string;
  date: string;
  auteur: string;
  supprimable?: boolean; // vrai si l'admin connecté en est l'auteur (lui seul peut la supprimer)
};

/** Demande d'étude (formulaire en 3 étapes de /devis sur le site). */
/** Un fichier joint par le client à sa demande d'étude. */
export type DocumentJoint = {
  id: string;
  nom: string; // ex. « Facture janvier.pdf »
  rubrique?: string; // ex. « Les 12 dernières factures » (absente pour les données de démo)
  ouvrable: boolean; // faux = document fictif des données de démo (pas de vrai fichier)
};

export type Etude = {
  id: string;
  reference: string; // ex. « ET-2026-016 »

  // Étape 1 du formulaire : « Vos informations »
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  typeClient: TypeClient;
  matricule?: string; // matricule fiscal (raison sociale uniquement)
  typeProjet: TypeProjet;

  // Étapes 2 et 3 : les champs changent selon le type de projet,
  // on les garde donc sous forme de listes « libellé : valeur »
  etape2: InfoLigne[]; // « Détails du projet »
  etape3: InfoLigne[]; // « Dimensions de l'installation »
  documents: DocumentJoint[]; // fichiers joints par le client

  // Suivi interne (admin)
  statut: EtudeStatut;
  dateCreation: string; // date ISO
  visiteTechnique?: string; // date ISO de la visite planifiée
  // auteur : nom de l'admin ; null = étape automatique (demande reçue depuis le site)
  historique: { statut: EtudeStatut; date: string; auteur: string | null }[];
  notes: NoteInterne[];
  devis: LigneDevis[];
  // Devis enregistré : son taux de TVA, la date et l'auteur du dernier enregistrement
  // (absent tant que le devis n'a jamais été enregistré)
  devisEnregistre?: { tauxTva: number; dateModification: string; enregistrePar: string | null };
};

/** Une étude dans la LISTE : sans les étapes 2 et 3, les documents, l'historique, les notes ni le devis. */
export type EtudeResume = Omit<
  Etude,
  "etape2" | "etape3" | "documents" | "historique" | "notes" | "devis" | "visiteTechnique"
>;

/** Réponse envoyée depuis l'admin à un message de contact. */
export type ReponseMessage = {
  id: string;
  texte: string;
  auteur: string; // nom de l'admin qui a répondu (au moment de l'envoi)
  date: string; // date ISO de l'envoi
};

/** Message du formulaire de contact (section #contact du site). */
export type Message = {
  id: string;
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  message: string;
  statut: MessageStatut;
  dateCreation: string; // date ISO
  reponses: ReponseMessage[]; // réponses envoyées depuis l'admin
};

/** Message sans ses réponses : ce qu'affichent la liste et le tableau de bord. */
export type MessageResume = Omit<Message, "reponses">;

/** Demande de devis envoyée depuis le panier du site. */
export type DevisPanier = {
  id: string;
  reference: string; // ex. « DP-2026-006 »
  nom: string;
  telephone: string;
  email: string;
  reception: Reception;
  adresse?: string; // adresse de livraison ; absente pour un retrait en atelier
  lignes: { produit: string; quantite: number }[]; // produits ajoutés au panier
  message?: string; // commentaire facultatif du client
  statut: DevisPanierStatut;
  dateCreation: string; // date ISO
  bonLivraison?: string; // n° du bon de livraison remis au client (commande livrée)
};

/** Fiche complète d'une demande panier : en plus, l'historique, le devis et les sorties de stock. */
export type DevisPanierDetail = DevisPanier & {
  // auteur : nom de l'admin ; null = étape automatique (demande reçue depuis le site)
  historique: { statut: DevisPanierStatut; date: string; auteur: string | null }[];
  devis: LigneDevis[]; // lignes du devis enregistré (vide s'il n'y en a pas encore)
  // Devis enregistré : taux de TVA, date et auteur du dernier enregistrement (absent sinon)
  devisEnregistre?: { tauxTva: number; dateModification: string; enregistrePar: string | null };
  sorties: MouvementStock[]; // sorties de stock de cette commande (référence DP-…), à la livraison
};

/** Juste de quoi faire un lien « DP-2026-002 » → /devis-panier/2 (page Stock). */
export type ReferenceDevisPanier = Pick<DevisPanier, "id" | "reference">;

/* ---------------- Contenu du site ---------------- */

/** Calculateurs du site (/calculateurs/...) qu'un produit peut ouvrir. */
export type Calculateur = "module" | "onduleur" | "batterie" | "variateur";

/** Produit du catalogue (page /equipements du site). Pas de prix : les prix sont sur le devis. */
/**
 * Ce que l'éditeur de devis doit savoir d'un produit : suggestions et remarques de stock.
 * Les identifiants servent à la livraison d'une commande panier (quelle ligne de stock diminuer).
 */
export type ProduitDevis = Pick<Produit, "id" | "nom" | "unitePuissance" | "stock" | "seuilAlerte"> & {
  modeles: { id: string; nom: string; puissance: number; stock: number }[];
};

export type Produit = {
  id: string;
  nom: string;
  categorie: string;
  marque: string;
  description: string;
  caracteristiques: string[]; // points forts affichés en liste
  image: string; // chemin de l'image (ex. /images/equipements/jonsol.jpg)
  ficheTechnique?: string; // chemin du PDF
  badge?: string; // ex. « Top Vente »
  calculateur?: Calculateur;
  unitePuissance: string; // une des unités de la liste « Unités de puissance » (ex. « kW »)
  // Modèles (utilisés par les calculateurs du site) avec leur stock
  // id = identifiant du modèle dans la base (absent pour un modèle pas encore enregistré)
  modeles: { id?: string; nom: string; puissance: number; stock: number }[];
  stock: number; // stock du produit, utilisé seulement s'il n'a AUCUN modèle
  seuilAlerte: number; // « stock faible » à partir de ce nombre de pièces (par défaut 10)
  visibilite: VisibiliteStatut;
  ordre: number; // position sur la page /equipements (1 = en premier)
};

/** Nouveauté de la section « À la Une chez Sun Solution » (page d'accueil du site). */
export type Nouveaute = {
  id: string;
  badge: string; // petite étiquette, ex. « Nouveauté Produit »
  titre: string;
  description: string;
  image: string; // chemin de l'image (ex. /images/new1.jpg)
  boutonTexte: string; // ex. « Voir la fiche technique »
  lien: string; // page du site ou fichier PDF ouvert par le bouton
  documentJoint?: boolean; // vrai si « lien » est un document PDF envoyé sur Cloudinary depuis le formulaire
  datePublication: string; // « 2026-11-20 »
  statut: PublicationStatut; // brouillon = non visible sur le site
  ordre: number; // position dans le carrousel (1 = en premier)
};

/** Catégorie de la page /projets du site (ex. « Centrale »).
 *  Simple texte : la liste est gérée dans la page « Catégories de projets ». */
export type CategorieProjet = string;

/** Projet / référence (page /projets du site). */
export type Projet = {
  id: string;
  titre: string;
  categorie: CategorieProjet;
  gouvernorat: string; // ex. « Sidi Bouzid »
  puissanceKwc: number; // toujours saisie en kWc (1 MWc = 1 000 kWc)
  description: string;
  image: string;
  statut: PublicationStatut; // brouillon = non visible sur le site
};

/* ---------------- Admin ---------------- */

// L'admin connecté, tel qu'il est envoyé au navigateur (barre du haut, Mon compte) :
// seulement le nom et l'e-mail (jamais l'identifiant de session ni le hash du mot de passe).
export interface AdminUser {
  nom: string;
  email: string;
}

/** Une ligne de la cloche « À traiter » : une demande qui attend une action. */
export interface ElementATraiter {
  id: string; // unique dans la liste (ex. « etude-16 »)
  type: "etude" | "message" | "devis";
  titre: string;
  description: string;
  date: string; // date de réception (ISO)
  href: string; // fiche à ouvrir
}

/** Compteurs affichés en badge dans le menu latéral. */
export interface NavCounters {
  etudes: number;
  messages: number;
  devisPanier: number;
  stock: number; // modèles en rupture ou en stock faible
}

/** Une ligne de résultat de la recherche globale (barre du haut). */
export interface ResultatRecherche {
  id: string;
  href: string; // fiche à ouvrir
  titre: string;
  detail: string;
}

/** Une rubrique de la recherche globale : le nombre total trouvé et les 5 premiers résultats. */
export interface GroupeRecherche {
  titre: string;
  icon: "clipboard" | "cart" | "mail" | "panel" | "briefcase"; // icône de la rubrique
  total: number;
  resultats: ResultatRecherche[];
}

/** Tout ce que le menu et la barre du haut affichent : pastilles, cloche, et l'heure de la lecture. */
export interface DonneesMenu {
  compteurs: NavCounters;
  aTraiter: ElementATraiter[]; // les 10 plus récents
  maintenant: string; // heure du serveur au moment de la lecture (ISO) : « il y a 2 h »
}

/* ---------------- Stock ---------------- */

/** Type d'un mouvement de stock. */
export type TypeMouvement = "reception" | "sortie" | "correction";

/** Un mouvement de stock (page Stock) : chaque entrée ou sortie de pièces est enregistrée. */
export type MouvementStock = {
  id: string;
  date: string; // date ISO
  produitId: string; // produit concerné (lien vers sa fiche)
  modele: string; // nom du modèle (ou du produit s'il n'a pas de modèle)
  type: TypeMouvement;
  quantite: number; // positive pour une entrée (+20), négative pour une sortie (−20)
  reference?: string; // bon de livraison fournisseur (BL-…) ou devis client (DP-…)
  motif?: string; // fournisseur, client, raison d'une correction…
  bonLivraison?: string; // sortie : n° du bon de livraison remis au client
};

/* ---------------- Paramètres ---------------- */

export interface Parametres {
  // Coordonnées affichées sur le site et sur les devis
  entreprise: {
    email: string;
    telephone: string;
    adresse: string;
    lienMaps: string;
    slogan: string;
  };
  // Chiffres de la page d'accueil (haut de page + bandeau)
  chiffres: {
    calculAuto: boolean; // true = installations et puissance calculées depuis les projets publiés
    installations: number;
    puissanceKwc: number;
    anneesExperience: number;
    garantiePanneaux: number; // en années
    clientsSatisfaits: number; // en %
  };
  // Qui reçoit un e-mail à chaque nouvelle demande
  notifications: {
    destinataires: string[];
    etudes: boolean;
    messages: boolean;
    devisPanier: boolean;
  };
  // Valeurs par défaut des devis et du stock
  devis: {
    tauxTva: number;
    validiteJours: number;
    texteBasDePage: string;
    seuilAlerteStock: number;
  };
}

/** Ce dont l'éditeur de devis a besoin : les coordonnées et les réglages des devis (pas les notifications). */
export type ReglagesDevis = Pick<Parametres, "entreprise" | "devis">;
