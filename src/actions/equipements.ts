"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des équipements (écritures dans la base).

   Chaque action suit toujours les mêmes étapes :
   1. (plus tard) vérifier que l'admin est connecté
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant

   ⚠️ Une Server Action peut être appelée par une requête POST directe,
   pas seulement par nos boutons : les vérifications 1 et 2 sont obligatoires.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { DOSSIERS, supprimerFichiersCloudinary, type TypeFichier } from "@/lib/cloudinary";
import type { FichierEnvoye } from "@/lib/envoiCloudinary";
import { prisma } from "@/lib/prisma";
import { type DonneesProduit, verifierProduit } from "@/lib/validationProduit";

/** Réponse renvoyée par chaque action au composant qui l'appelle. */
export type ResultatAction = { ok: true } | { ok: false; erreur: string };

/** Interrupteur « En ligne » : affiche (true) ou masque (false) un produit sur le site. */
export async function changerVisibilite(id: string, enLigne: boolean): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "" || typeof enLigne !== "boolean") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Écrire dans la base
  try {
    await prisma.produit.update({
      where: { id },
      data: { visibilite: enLigne ? "en_ligne" : "masque" },
    });
  } catch (erreur) {
    // P2025 = aucune ligne trouvée (produit supprimé entre-temps)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2025") {
      return { ok: false, erreur: "Ce produit n'existe plus. Actualisez la page." };
    }
    // Autre problème (base arrêtée…) : détail dans le terminal, message simple pour l'admin
    console.error("changerVisibilite :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }

  // 4. Les pages Équipements seront relues dans la base à la prochaine visite
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Supprime un produit (et ses modèles, automatiquement : onDelete Cascade).
 * Refusé si le produit a un historique de stock : on ne perd jamais l'historique.
 */
export async function supprimerProduit(id: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (typeof id !== "string" || id === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // Fichiers du produit sur Cloudinary (à supprimer après le produit)
  let fichiersDuProduit: (string | null)[] = [];

  try {
    // 3a. Le produit existe-t-il ? On garde au passage les identifiants de ses fichiers
    const produit = await prisma.produit.findUnique({
      where: { id },
      select: { imagePublicId: true, ficheTechniquePublicId: true },
    });
    if (!produit) {
      return { ok: false, erreur: "Ce produit n'existe plus. Actualisez la page." };
    }
    fichiersDuProduit = [produit.imagePublicId, produit.ficheTechniquePublicId];

    // 3b. Le produit a-t-il des mouvements de stock (réceptions, sorties, corrections) ?
    const nbMouvements = await prisma.mouvementStock.count({ where: { produitId: id } });
    if (nbMouvements > 0) {
      return {
        ok: false,
        erreur: "Ce produit a un historique de stock : il ne peut pas être supprimé. Masquez-le plutôt.",
      };
    }

    // 3c. Pas d'historique : suppression (les modèles partent avec lui)
    await prisma.produit.delete({ where: { id } });
  } catch (erreur) {
    if (erreur instanceof Prisma.PrismaClientKnownRequestError) {
      // P2025 = produit introuvable (déjà supprimé)
      if (erreur.code === "P2025") {
        return { ok: false, erreur: "Ce produit n'existe plus. Actualisez la page." };
      }
      // P2003 = bloqué par un lien (un mouvement ajouté entre le comptage et la suppression)
      if (erreur.code === "P2003") {
        return {
          ok: false,
          erreur: "Ce produit a un historique de stock : il ne peut pas être supprimé. Masquez-le plutôt.",
        };
      }
    }
    console.error("supprimerProduit :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // 3d. Le produit est supprimé : son image et sa fiche ne servent plus → suppression sur Cloudinary
  await supprimerFichiersCloudinary(fichiersDuProduit);

  // 4. Les pages Équipements seront relues dans la base
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/** Fichiers envoyés sur Cloudinary par le formulaire (seulement s'ils ont été changés). */
export type FichiersProduit = { image?: FichierEnvoye; fiche?: FichierEnvoye };

/**
 * Vérifie qu'un fichier envoyé vient bien de NOTRE compte Cloudinary et du bon dossier.
 * Sans cette vérification, on pourrait enregistrer n'importe quelle image d'Internet.
 * Renvoie un message d'erreur, ou null si tout va bien.
 */
function verifierFichierEnvoye(fichier: unknown, type: TypeFichier): string | null {
  if (fichier === undefined) return null; // pas de nouveau fichier : rien à vérifier

  const { url, publicId } = (fichier ?? {}) as { url?: unknown; publicId?: unknown };
  const debutAdresse = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  const dossier = `${DOSSIERS[type].dossier}/`;

  if (
    typeof url !== "string" ||
    typeof publicId !== "string" ||
    !url.startsWith(debutAdresse) || // vient bien de notre compte
    !publicId.startsWith(dossier) || // est bien rangé dans le bon dossier
    !url.includes(publicId) // l'adresse correspond bien à cet identifiant
  ) {
    return type === "image" ? "Image invalide. Déposez-la à nouveau." : "Fiche technique invalide. Déposez-la à nouveau.";
  }
  return null;
}

/**
 * Enregistre les modifications d'un produit existant (formulaire /equipements/[id]).
 * - Le stock n'est JAMAIS pris du navigateur : il ne change que par la page Stock.
 * - `fichiers` : nouvelle image et/ou nouvelle fiche, déjà envoyées sur Cloudinary par le navigateur.
 * - Après l'enregistrement, les fichiers devenus inutiles sont supprimés de Cloudinary.
 */
export async function modifierProduit(
  id: string,
  donnees: DonneesProduit,
  fichiers: FichiersProduit = {},
): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Les nouveaux fichiers viennent-ils bien de notre Cloudinary ?
  if (typeof fichiers !== "object" || fichiers === null) {
    return { ok: false, erreur: "Données invalides." };
  }
  const erreurFichier = verifierFichierEnvoye(fichiers.image, "image") ?? verifierFichierEnvoye(fichiers.fiche, "fiche");
  if (erreurFichier) {
    return { ok: false, erreur: erreurFichier };
  }

  // 3. Vérifications du produit + écriture dans la base (fonction ci-dessous)
  const resultat = await enregistrerModifications(id, donnees, fichiers);

  if (!resultat.ok) {
    // Échec : les fichiers qui viennent d'être envoyés ne serviront à rien → on les supprime
    await supprimerFichiersCloudinary([fichiers.image?.publicId, fichiers.fiche?.publicId]);
    return { ok: false, erreur: resultat.erreur };
  }

  // Succès : les ANCIENS fichiers ne sont plus utilisés → on les supprime
  await supprimerFichiersCloudinary(resultat.anciensPublicIds);

  // 4. Les pages Équipements seront relues dans la base
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/**
 * Partie « base de données » de modifierProduit (non exportée : appelée seulement par elle).
 * Tout est écrit dans une transaction : soit tout est enregistré, soit rien.
 * Renvoie aussi les identifiants Cloudinary des anciens fichiers remplacés.
 */
// Ce que renvoie la transaction : un message d'erreur, OU la liste des anciens fichiers
type ResultatTransaction = { erreur: string } | { anciensPublicIds: string[] };

async function enregistrerModifications(
  id: string,
  donnees: DonneesProduit,
  fichiers: FichiersProduit,
): Promise<{ ok: true; anciensPublicIds: string[] } | { ok: false; erreur: string }> {
  // Vérifier les données reçues (mêmes règles que le formulaire)
  if (typeof id !== "string" || id === "" || typeof donnees !== "object" || donnees === null) {
    return { ok: false, erreur: "Données invalides." };
  }
  const erreurs = verifierProduit(donnees);
  const premiereErreur = Object.values(erreurs)[0];
  if (premiereErreur) {
    return { ok: false, erreur: premiereErreur };
  }

  try {
    // Transaction : renvoie { erreur } si quelque chose ne va pas, sinon { anciensPublicIds }.
    // Toutes les vérifications sont faites AVANT la première écriture.
    const resultatTransaction = await prisma.$transaction(async (tx): Promise<ResultatTransaction> => {
      // a. Le produit tel qu'il est dans la base (stock, modèles et fichiers actuels)
      const actuel = await tx.produit.findUnique({
        where: { id },
        select: {
          stock: true,
          imagePublicId: true,
          ficheTechniquePublicId: true,
          modeles: { select: { id: true, stock: true } },
        },
      });
      if (!actuel) return { erreur: "Ce produit n'existe plus. Actualisez la page." };

      // b. Les noms choisis dans les listes → leurs identifiants dans la base
      const categorie = await tx.categorie.findUnique({ where: { nom: donnees.categorie }, select: { id: true } });
      if (!categorie) return { erreur: `La catégorie « ${donnees.categorie} » n'existe plus. Actualisez la page.` };
      const marque = await tx.marque.findUnique({ where: { nom: donnees.marque }, select: { id: true } });
      if (!marque) return { erreur: `La marque « ${donnees.marque} » n'existe plus. Actualisez la page.` };
      const unite = await tx.unite.findUnique({ where: { nom: donnees.unitePuissance }, select: { id: true } });
      if (!unite) return { erreur: `L'unité « ${donnees.unitePuissance} » n'existe plus. Actualisez la page.` };

      // c. Classer les modèles : gardés (avec id), nouveaux (sans id), retirés (absents de la liste)
      const idsActuels = actuel.modeles.map((m) => m.id);
      const gardes = donnees.modeles.filter((m) => m.id !== undefined);
      const nouveaux = donnees.modeles.filter((m) => m.id === undefined);
      const idsGardes = gardes.map((m) => m.id);
      const retires = actuel.modeles.filter((m) => !idsGardes.includes(m.id));

      // Sécurité : un modèle gardé doit bien appartenir à CE produit
      if (gardes.some((m) => !idsActuels.includes(m.id as string))) {
        return { erreur: "Un modèle ne correspond pas à ce produit. Actualisez la page." };
      }

      // d. Règle du stock (aucune pièce ne doit disparaître)
      let stockProduit = actuel.stock;
      const stockDesRetires = retires.reduce((total, m) => total + m.stock, 0);
      if (stockDesRetires > 0) {
        // Retirer un modèle qui a du stock est refusé… sauf s'il ne reste plus aucun modèle :
        // dans ce cas, son stock revient au produit
        if (gardes.length > 0) {
          return { erreur: "Un modèle retiré a encore du stock : retirez d'abord ses pièces depuis la page Stock." };
        }
        stockProduit += stockDesRetires;
      }
      // Premier modèle d'un produit qui n'en a plus : il reçoit le stock du produit
      let stockPremierNouveau = 0;
      if (gardes.length === 0 && nouveaux.length > 0) {
        stockPremierNouveau = stockProduit;
        stockProduit = 0;
      }

      // e. Écritures
      await tx.modele.deleteMany({ where: { id: { in: retires.map((m) => m.id) } } });

      await tx.produit.update({
        where: { id },
        data: {
          nom: donnees.nom.trim(),
          description: donnees.description.trim(),
          caracteristiques: donnees.caracteristiques.map((c) => c.trim()).filter((c) => c !== ""),
          badge: donnees.badge?.trim() || null, // texte vide → null (pas de badge)
          calculateur: donnees.calculateur ?? null,
          seuilAlerte: donnees.seuilAlerte,
          visibilite: donnees.visibilite,
          ordre: donnees.ordre,
          stock: stockProduit, // calculé ici, jamais reçu du navigateur
          categorieId: categorie.id,
          marqueId: marque.id,
          uniteId: unite.id,
          // Nouveaux fichiers. undefined (pas de nouveau fichier) = Prisma ne touche pas à la colonne
          image: fichiers.image?.url,
          imagePublicId: fichiers.image?.publicId,
          ficheTechnique: fichiers.fiche?.url,
          ficheTechniquePublicId: fichiers.fiche?.publicId,
        },
      });

      // Modèles dans l'ordre du formulaire (ordre = 1, 2, 3…)
      for (const [index, m] of donnees.modeles.entries()) {
        if (m.id !== undefined) {
          // Modèle gardé : nom, puissance et ordre (son stock ne change pas)
          await tx.modele.update({
            where: { id: m.id },
            data: { nom: m.nom.trim(), puissance: m.puissance, ordre: index + 1 },
          });
        } else {
          // Nouveau modèle : stock à 0 (sauf le premier d'un produit sans modèle, voir d.)
          await tx.modele.create({
            data: {
              produitId: id,
              nom: m.nom.trim(),
              puissance: m.puissance,
              ordre: index + 1,
              stock: m === nouveaux[0] ? stockPremierNouveau : 0,
            },
          });
        }
      }

      // f. Anciens fichiers remplacés (à supprimer de Cloudinary APRÈS la transaction)
      //    null = ancienne image du dossier public/ (données de démo) : rien à supprimer
      const anciensPublicIds: string[] = [];
      if (fichiers.image && actuel.imagePublicId) anciensPublicIds.push(actuel.imagePublicId);
      if (fichiers.fiche && actuel.ficheTechniquePublicId) anciensPublicIds.push(actuel.ficheTechniquePublicId);

      return { anciensPublicIds }; // aucune erreur : la transaction est validée
    });

    if ("erreur" in resultatTransaction) {
      return { ok: false, erreur: resultatTransaction.erreur };
    }
    return { ok: true, anciensPublicIds: resultatTransaction.anciensPublicIds };
  } catch (erreur) {
    // P2002 = valeur en double interdite par @@unique (deux modèles du même nom)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      return { ok: false, erreur: "Deux modèles portent le même nom. Modifiez l'un des deux." };
    }
    console.error("modifierProduit :", erreur);
    return { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." };
  }
}

/** Stock de départ saisi à la création : celui du produit (sans modèle) ou celui de chaque modèle. */
export type StockInitial = {
  produit: number; // utilisé seulement si le produit n'a AUCUN modèle
  modeles: number[]; // dans le même ordre que donnees.modeles
};

/**
 * Ajoute un nouveau produit (formulaire /equipements/nouveau).
 * - L'image est obligatoire (déjà envoyée sur Cloudinary par le navigateur).
 * - Le stock de départ est autorisé : il crée un mouvement « Stock initial » dans l'historique,
 *   pour que chaque pièce ait une trace dès le premier jour.
 */
export async function ajouterProduit(
  donnees: DonneesProduit,
  stockInitial: StockInitial,
  fichiers: FichiersProduit,
): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2a. Fichiers : l'image est obligatoire, et doit venir de notre Cloudinary
  if (typeof fichiers !== "object" || fichiers === null) {
    return { ok: false, erreur: "Données invalides." };
  }
  if (!fichiers.image) {
    return { ok: false, erreur: "Ajoutez une image du produit." };
  }
  const erreurFichier = verifierFichierEnvoye(fichiers.image, "image") ?? verifierFichierEnvoye(fichiers.fiche, "fiche");
  if (erreurFichier) {
    return { ok: false, erreur: erreurFichier };
  }

  // 2b à 3 : vérifications + écriture (fonction ci-dessous)
  const resultat = await creerProduit(donnees, stockInitial, fichiers);

  if (!resultat.ok) {
    // Échec : les fichiers qui viennent d'être envoyés ne serviront à rien → on les supprime
    await supprimerFichiersCloudinary([fichiers.image.publicId, fichiers.fiche?.publicId]);
    return resultat;
  }

  // 4. Les pages Équipements (et Stock) seront relues dans la base
  revalidatePath("/equipements");
  revalidatePath("/stock");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/** Partie « base de données » de ajouterProduit (non exportée). */
async function creerProduit(
  donnees: DonneesProduit,
  stockInitial: StockInitial,
  fichiers: FichiersProduit,
): Promise<ResultatAction> {
  // 2b. Vérifier le produit (mêmes règles que le formulaire)
  if (typeof donnees !== "object" || donnees === null) {
    return { ok: false, erreur: "Données invalides." };
  }
  const erreurs = verifierProduit(donnees);
  const premiereErreur = Object.values(erreurs)[0];
  if (premiereErreur) {
    return { ok: false, erreur: premiereErreur };
  }
  // Un nouveau produit n'a que des nouveaux modèles (aucun id)
  if (donnees.modeles.some((m) => m.id !== undefined)) {
    return { ok: false, erreur: "Données invalides." };
  }

  // 2c. Vérifier le stock de départ : nombres entiers, 0 ou plus, un par modèle
  const estStockValide = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 0;
  if (
    typeof stockInitial !== "object" ||
    stockInitial === null ||
    !estStockValide(stockInitial.produit) ||
    !Array.isArray(stockInitial.modeles) ||
    stockInitial.modeles.length !== donnees.modeles.length ||
    !stockInitial.modeles.every(estStockValide)
  ) {
    return { ok: false, erreur: "Le stock de départ doit être un nombre entier (0 ou plus)." };
  }
  const aDesModeles = donnees.modeles.length > 0;

  try {
    // 3. Transaction : le produit, ses modèles et les mouvements « Stock initial », tout ou rien
    const erreurTransaction = await prisma.$transaction(async (tx) => {
      // a. Les noms choisis dans les listes → leurs identifiants
      const categorie = await tx.categorie.findUnique({ where: { nom: donnees.categorie }, select: { id: true } });
      if (!categorie) return `La catégorie « ${donnees.categorie} » n'existe plus. Actualisez la page.`;
      const marque = await tx.marque.findUnique({ where: { nom: donnees.marque }, select: { id: true } });
      if (!marque) return `La marque « ${donnees.marque} » n'existe plus. Actualisez la page.`;
      const unite = await tx.unite.findUnique({ where: { nom: donnees.unitePuissance }, select: { id: true } });
      if (!unite) return `L'unité « ${donnees.unitePuissance} » n'existe plus. Actualisez la page.`;

      // b. Le produit et ses modèles (créés ensemble). L'id est généré par la base.
      const produit = await tx.produit.create({
        data: {
          nom: donnees.nom.trim(),
          description: donnees.description.trim(),
          caracteristiques: donnees.caracteristiques.map((c) => c.trim()).filter((c) => c !== ""),
          badge: donnees.badge?.trim() || null,
          calculateur: donnees.calculateur ?? null,
          seuilAlerte: donnees.seuilAlerte,
          visibilite: donnees.visibilite,
          ordre: donnees.ordre,
          stock: aDesModeles ? 0 : stockInitial.produit, // avec des modèles, le stock est sur chaque modèle
          image: fichiers.image!.url, // vérifiée plus haut (ajouterProduit)
          imagePublicId: fichiers.image!.publicId,
          ficheTechnique: fichiers.fiche?.url ?? null,
          ficheTechniquePublicId: fichiers.fiche?.publicId ?? null,
          categorieId: categorie.id,
          marqueId: marque.id,
          uniteId: unite.id,
          modeles: {
            create: donnees.modeles.map((m, index) => ({
              nom: m.nom.trim(),
              puissance: m.puissance,
              ordre: index + 1,
              stock: stockInitial.modeles[index],
            })),
          },
        },
        // On récupère les modèles créés (avec leur id) pour les mouvements
        select: { id: true, nom: true, modeles: { select: { id: true, nom: true, stock: true } } },
      });

      // c. Un mouvement « Stock initial » pour chaque stock de départ supérieur à 0
      //    (type « correction » : ce n'est pas une livraison fournisseur, c'est un comptage)
      const mouvements = aDesModeles
        ? produit.modeles.map((m) => ({ quantite: m.stock, libelle: m.nom, modeleId: m.id }))
        : [{ quantite: stockInitial.produit, libelle: produit.nom, modeleId: null }];

      for (const mvt of mouvements) {
        if (mvt.quantite === 0) continue;
        await tx.mouvementStock.create({
          data: {
            type: "correction",
            quantite: mvt.quantite,
            libelle: mvt.libelle, // nom au moment du mouvement (gardé même si le modèle est renommé)
            motif: "Stock initial",
            produitId: produit.id,
            modeleId: mvt.modeleId,
          },
        });
      }

      return null; // aucune erreur : la transaction est validée
    });

    if (erreurTransaction) {
      return { ok: false, erreur: erreurTransaction };
    }
  } catch (erreur) {
    console.error("ajouterProduit :", erreur);
    return { ok: false, erreur: "Ajout impossible. Réessayez dans un instant." };
  }

  return { ok: true };
}

/* ---------------- Catégories, marques et unités ---------------- */

/** Les 3 listes gérées sur la page « Catégories, marques & unités ». */
export type ListeEquipements = "categorie" | "marque" | "unite";

// Mots affichés dans les messages (« La catégorie… », « La marque… », « L'unité… »)
const LIBELLES: Record<ListeEquipements, string> = {
  categorie: "La catégorie",
  marque: "La marque",
  unite: "L'unité",
};

/** Vrai si `liste` est bien l'une des 3 listes (la valeur vient du navigateur). */
function estListeValide(liste: unknown): liste is ListeEquipements {
  return liste === "categorie" || liste === "marque" || liste === "unite";
}

/** Ajoute un nom à une liste (catégories, marques ou unités). */
export async function ajouterElementListe(liste: ListeEquipements, nom: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (!estListeValide(liste) || typeof nom !== "string") {
    return { ok: false, erreur: "Données invalides." };
  }
  const nomPropre = nom.trim();
  if (nomPropre === "" || nomPropre.length > 60) {
    return { ok: false, erreur: "Le nom doit contenir entre 1 et 60 caractères." };
  }

  try {
    // 3a. Doublon sans tenir compte des majuscules (« jonsol » = « Jonsol »)
    //     @unique dans la base, lui, fait la différence : on vérifie donc ici
    const filtre = { nom: { equals: nomPropre, mode: "insensitive" as const } };
    let existe;
    if (liste === "categorie") existe = await prisma.categorie.findFirst({ where: filtre });
    else if (liste === "marque") existe = await prisma.marque.findFirst({ where: filtre });
    else existe = await prisma.unite.findFirst({ where: filtre });

    if (existe) {
      return { ok: false, erreur: `« ${nomPropre} » existe déjà.` };
    }

    // 3b. Ajout
    if (liste === "categorie") await prisma.categorie.create({ data: { nom: nomPropre } });
    else if (liste === "marque") await prisma.marque.create({ data: { nom: nomPropre } });
    else await prisma.unite.create({ data: { nom: nomPropre } });
  } catch (erreur) {
    // P2002 = même nom ajouté au même moment par quelqu'un d'autre (@unique)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      return { ok: false, erreur: `« ${nomPropre} » existe déjà.` };
    }
    console.error("ajouterElementListe :", erreur);
    return { ok: false, erreur: "Ajout impossible. Réessayez dans un instant." };
  }

  // 4. Les listes (filtres, formulaire) seront relues dans la base
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}

/** Supprime un nom d'une liste. Refusé s'il est encore utilisé par un produit. */
export async function supprimerElementListe(liste: ListeEquipements, nom: string): Promise<ResultatAction> {
  // 1. TODO (connexion admin) : vérifier ici que l'admin est connecté

  // 2. Vérifier les données reçues
  if (!estListeValide(liste) || typeof nom !== "string" || nom === "") {
    return { ok: false, erreur: "Données invalides." };
  }

  // 3. Suppression. Pas de comptage avant : la base refuse elle-même
  //    si un produit utilise encore ce nom (onDelete: Restrict → erreur P2003)
  try {
    if (liste === "categorie") await prisma.categorie.delete({ where: { nom } });
    else if (liste === "marque") await prisma.marque.delete({ where: { nom } });
    else await prisma.unite.delete({ where: { nom } });
  } catch (erreur) {
    if (erreur instanceof Prisma.PrismaClientKnownRequestError) {
      // P2003 = encore utilisé par au moins un produit
      if (erreur.code === "P2003") {
        return {
          ok: false,
          erreur: `${LIBELLES[liste]} « ${nom} » est utilisée par des produits : modifiez-les d'abord.`,
        };
      }
      // P2025 = déjà supprimé
      if (erreur.code === "P2025") {
        return { ok: false, erreur: `« ${nom} » n'existe plus. Actualisez la page.` };
      }
    }
    console.error("supprimerElementListe :", erreur);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  // 4. Les listes seront relues dans la base
  revalidatePath("/equipements");

  // 5. Tout s'est bien passé
  return { ok: true };
}
