/* ------------------------------------------------------------------
   GET /api/site/contenu : le contenu du SITE PUBLIC géré dans l'admin
   (page /projets, carrousel des nouveautés, coordonnées, chiffres de l'accueil).
   Protégée par la clé secrète CLE_API_SITE_PUBLIC, comme /api/site/catalogue.

   Renvoie SEULEMENT :
   - les projets PUBLIÉS (le plus récent en premier, comme dans l'admin),
   - les nouveautés PUBLIÉES (dans l'ordre du carrousel choisi dans l'admin),
   - les coordonnées et les chiffres de la page Paramètres.
   Un brouillon n'apparaît jamais sur le site.
   Jamais les identifiants Cloudinary, les dates internes, les destinataires
   des notifications ni les réglages des devis (TVA, validité…).

   Le site garde la réponse en cache 1 minute : il demande le contenu
   au plus une fois par minute, quel que soit le nombre de visiteurs.
------------------------------------------------------------------ */
import { repondre, verifierCle } from "@/lib/apiSite";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";

const ROUTE = "GET /api/site/contenu";

export async function GET(requete: Request) {
  // 1. La clé secrète du site public
  const acces = verifierCle(requete, ROUTE);
  if ("reponse" in acces) return acces.reponse;

  try {
    // 2. Les 4 lectures en même temps (« select » : on choisit chaque champ envoyé)
    const [projets, nouveautes, ligneParametres, totaux] = await Promise.all([
      prisma.projet.findMany({
        where: { statut: "publie" },
        orderBy: [{ dateCreation: "desc" }, { id: "desc" }], // même ordre que dans l'admin
        select: {
          id: true,
          titre: true,
          description: true,
          gouvernorat: true,
          puissanceKwc: true,
          image: true,
          categorie: { select: { nom: true } },
        },
      }),
      prisma.nouveaute.findMany({
        where: { statut: "publie" },
        orderBy: [{ ordre: "asc" }, { id: "asc" }], // ordre du carrousel
        select: {
          id: true,
          badge: true,
          titre: true,
          description: true,
          image: true,
          boutonTexte: true,
          lien: true,
          datePublication: true,
        },
      }),
      prisma.parametres.findUnique({ where: { id: "principal" } }),
      // Chiffres automatiques : nombre de projets publiés et puissance totale (même calcul que la page Paramètres)
      prisma.projet.aggregate({
        where: { statut: "publie" },
        _count: true,
        _sum: { puissanceKwc: true },
      }),
    ]);

    // Ligne des paramètres absente (base neuve, avant le seed) → valeurs par défaut
    const p = ligneParametres ?? PARAMETRES_DEFAUT;

    // Installations et puissance : calculées depuis les projets publiés, ou saisies à la main
    // Arrondi à 1 décimale : additionner des nombres à virgule donne parfois 1737.6999999…
    const puissanceAuto = Math.round((totaux._sum.puissanceKwc ?? 0) * 10) / 10;

    // 3. Mise en forme
    return repondre(200, {
      ok: true,
      projets: projets.map(({ categorie, ...projet }) => ({
        ...projet,
        categorie: categorie.nom, // ex. « Résidentiel »
      })),
      nouveautes: nouveautes.map((n) => ({
        ...n,
        datePublication: n.datePublication.toISOString().slice(0, 10), // « 2026-12-31 » (date seule)
      })),
      coordonnees: {
        email: p.email,
        telephone: p.telephone,
        adresse: p.adresse,
        lienMaps: p.lienMaps, // vide = pas de lien
        slogan: p.slogan,
      },
      chiffres: {
        installations: p.calculAuto ? totaux._count : p.installations,
        puissanceKwc: p.calculAuto ? puissanceAuto : p.puissanceKwc,
        anneesExperience: p.anneesExperience,
        garantiePanneaux: p.garantiePanneaux, // en années
        clientsSatisfaits: p.clientsSatisfaits, // en %
      },
    });
  } catch (erreur) {
    // Le site garde alors sa dernière version (seule une bonne réponse remplace son cache)
    console.error(`${ROUTE} :`, erreur);
    return repondre(500, { ok: false, erreur: "Contenu indisponible." });
  }
}
