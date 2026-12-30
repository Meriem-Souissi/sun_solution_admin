/* ------------------------------------------------------------------
   GET /api/site/catalogue : le catalogue des équipements, pour le SITE PUBLIC
   (page /equipements, calculateurs, panier). Protégée par la clé secrète
   CLE_API_SITE_PUBLIC, comme les routes qui reçoivent les formulaires.

   Renvoie SEULEMENT :
   - les produits « en ligne » (un produit masqué n'apparaît pas sur le site),
   - dans l'ordre choisi dans l'admin,
   - avec les champs affichés par le site.
   Jamais le stock, les seuils d'alerte, les identifiants Cloudinary ni les dates.

   Le site garde la réponse en cache 1 minute : il demande le catalogue
   au plus une fois par minute, quel que soit le nombre de visiteurs.
------------------------------------------------------------------ */
import { repondre, verifierCle } from "@/lib/apiSite";
import { prisma } from "@/lib/prisma";

const ROUTE = "GET /api/site/catalogue";

export async function GET(requete: Request) {
  // 1. La clé secrète du site public
  const acces = verifierCle(requete, ROUTE);
  if ("reponse" in acces) return acces.reponse;

  // 2. Les produits en ligne, avec leurs modèles (« select » : on choisit chaque champ envoyé)
  try {
    const produits = await prisma.produit.findMany({
      where: { visibilite: "en_ligne" },
      orderBy: [{ ordre: "asc" }, { nom: "asc" }],
      select: {
        id: true,
        nom: true,
        description: true,
        caracteristiques: true,
        image: true,
        ficheTechnique: true,
        badge: true,
        calculateur: true,
        categorie: { select: { nom: true } },
        unite: { select: { nom: true } },
        modeles: {
          orderBy: [{ ordre: "asc" }, { nom: "asc" }],
          select: { nom: true, puissance: true },
        },
      },
    });

    // 3. Mise en forme : la catégorie et l'unité deviennent de simples textes
    return repondre(200, {
      ok: true,
      produits: produits.map(({ categorie, unite, ...produit }) => ({
        ...produit,
        categorie: categorie.nom, // ex. « Onduleurs triphasés »
        unite: unite.nom, // unité de puissance des modèles : « Wc », « kW » ou « HP »
      })),
    });
  } catch (erreur) {
    // Le site garde alors sa dernière version du catalogue (seule une bonne réponse remplace son cache)
    console.error(`${ROUTE} :`, erreur);
    return repondre(500, { ok: false, erreur: "Catalogue indisponible." });
  }
}
