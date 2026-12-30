/*
  Seed : remplit la base de DÉVELOPPEMENT avec les données de démo (prisma/demo/).

  Lancement :  npx prisma db seed

  ⚠️ Ne JAMAIS lancer ce script sur la base de production :
     il commence par VIDER les tables.

  Ce script tourne en dehors de Next (avec tsx) : il crée donc son propre
  client Prisma au lieu d'importer src/lib/prisma.ts (réservé à Next).
*/

import "dotenv/config"; // charge DATABASE_URL depuis le fichier .env

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { CATEGORIES, MARQUES, UNITES, produits } from "./demo/equipements";
import { mouvementsStock } from "./demo/mouvementsStock";
import { nouveautes } from "./demo/nouveautes";
import { messages } from "./demo/messages";
import { CATEGORIES_PROJET, projets } from "./demo/projets";
import { PARAMETRES_DEFAUT } from "../src/lib/parametresDefaut";
import { creerDevisPanierDemo } from "./demo/devisPanierDemo";
import { creerEtudesDemo } from "./demo/etudesDemo";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  // Sécurité : on refuse de vider une base qui n'est pas sur ce PC
  const adresse = process.env.DATABASE_URL ?? "";
  if (!adresse.includes("localhost") && !adresse.includes("127.0.0.1")) {
    throw new Error("Seed refusé : DATABASE_URL ne pointe pas vers une base locale.");
  }

  // Tout se fait dans une transaction : si une étape échoue, rien n'est enregistré
  await prisma.$transaction(
    async (tx) => {
      // 1. On vide les tables, dans l'ordre INVERSE des liens
      //    (un mouvement dépend d'un produit, un produit dépend de sa marque…)
      // Une étude emporte avec elle son historique, ses notes, ses documents et son devis (Cascade)
      await tx.etude.deleteMany();
      await tx.demandePanier.deleteMany(); // ses lignes, son historique et son devis partent avec elle
      await tx.compteurReference.deleteMany(); // numéros ET-… et DP-… : repartent des données de démo
      await tx.reponseMessage.deleteMany(); // une réponse dépend de son message
      await tx.message.deleteMany();
      await tx.nouveaute.deleteMany(); // aucun lien avec les autres tables
      await tx.projet.deleteMany(); // un projet dépend de sa catégorie : on le supprime d'abord
      await tx.categorieProjet.deleteMany();
      await tx.mouvementStock.deleteMany();
      await tx.modele.deleteMany();
      await tx.produit.deleteMany();
      await tx.categorie.deleteMany();
      await tx.marque.deleteMany();
      await tx.unite.deleteMany();

      // 2. Les listes. On garde la correspondance « nom → id »
      //    pour relier ensuite chaque produit à sa catégorie, sa marque et son unité.
      const idCategorie = new Map<string, string>();
      for (const nom of CATEGORIES) {
        const categorie = await tx.categorie.create({ data: { nom } });
        idCategorie.set(nom, categorie.id);
      }

      const idMarque = new Map<string, string>();
      for (const nom of MARQUES) {
        const marque = await tx.marque.create({ data: { nom } });
        idMarque.set(nom, marque.id);
      }

      const idUnite = new Map<string, string>();
      for (const nom of UNITES) {
        const unite = await tx.unite.create({ data: { nom } });
        idUnite.set(nom, unite.id);
      }

      // 3. Les produits, avec leurs modèles
      for (const p of produits) {
        await tx.produit.create({
          data: {
            id: p.id, // on garde l'id de la démo (ex. « jonsol-550 ») : mêmes adresses de pages qu'avant
            nom: p.nom,
            description: p.description,
            caracteristiques: p.caracteristiques,
            image: p.image,
            ficheTechnique: p.ficheTechnique ?? null,
            badge: p.badge ?? null,
            calculateur: p.calculateur ?? null,
            stock: p.stock,
            seuilAlerte: p.seuilAlerte,
            visibilite: p.visibilite,
            ordre: p.ordre,
            categorieId: trouverId(idCategorie, p.categorie, "Catégorie"),
            marqueId: trouverId(idMarque, p.marque, "Marque"),
            uniteId: trouverId(idUnite, p.unitePuissance, "Unité"),
            // Crée aussi les lignes de la table « modeles », reliées à ce produit
            modeles: {
              create: p.modeles.map((m, index) => ({
                nom: m.nom,
                puissance: m.puissance,
                stock: m.stock,
                ordre: index + 1,
              })),
            },
          },
        });
      }

      // 4. Les mouvements de stock.
      //    La démo donne le NOM du modèle : on cherche son id.
      for (const mvt of mouvementsStock) {
        const produit = produits.find((p) => p.id === mvt.produitId);
        if (!produit) {
          throw new Error(`Mouvement ${mvt.id} : produit « ${mvt.produitId} » introuvable.`);
        }

        // Produit sans modèle → le mouvement concerne le produit lui-même
        let modeleId: string | null = null;
        if (produit.modeles.length > 0) {
          const modele = await tx.modele.findUnique({
            where: { produitId_nom: { produitId: produit.id, nom: mvt.modele } },
          });
          if (!modele) {
            throw new Error(`Mouvement ${mvt.id} : modèle « ${mvt.modele} » introuvable.`);
          }
          modeleId = modele.id;
        }

        await tx.mouvementStock.create({
          data: {
            date: new Date(mvt.date),
            type: mvt.type,
            quantite: mvt.quantite,
            libelle: mvt.modele,
            reference: mvt.reference ?? null,
            motif: mvt.motif ?? null,
            bonLivraison: mvt.bonLivraison ?? null,
            produitId: produit.id,
            modeleId,
          },
        });
      }

      // 5. Les catégories de projets, puis les projets
      const idCategorieProjet = new Map<string, string>();
      for (const nom of CATEGORIES_PROJET) {
        const categorie = await tx.categorieProjet.create({ data: { nom } });
        idCategorieProjet.set(nom, categorie.id);
      }

      // Les projets s'affichent du plus récent au plus ancien.
      // Pour garder l'ordre de la démo, le 1er projet reçoit la date la plus récente,
      // puis chaque projet suivant a 1 jour de moins.
      const maintenant = Date.now();
      const UN_JOUR = 24 * 60 * 60 * 1000;
      for (const [index, p] of projets.entries()) {
        await tx.projet.create({
          data: {
            id: p.id, // on garde l'id de la démo (mêmes adresses de pages qu'avant)
            titre: p.titre,
            description: p.description,
            gouvernorat: p.gouvernorat,
            puissanceKwc: p.puissanceKwc,
            image: p.image,
            statut: p.statut,
            dateCreation: new Date(maintenant - index * UN_JOUR),
            categorieId: trouverId(idCategorieProjet, p.categorie, "Catégorie de projet"),
          },
        });
      }

      // 6. Les nouveautés (carrousel de la page d'accueil)
      for (const n of nouveautes) {
        await tx.nouveaute.create({
          data: {
            id: n.id, // on garde l'id de la démo (mêmes adresses de pages qu'avant)
            badge: n.badge,
            titre: n.titre,
            description: n.description,
            image: n.image,
            boutonTexte: n.boutonTexte,
            lien: n.lien,
            datePublication: new Date(n.datePublication), // « 2026-09-15 » → date (colonne DATE, sans heure)
            statut: n.statut,
            ordre: n.ordre,
          },
        });
      }

      // 7. Les messages du formulaire de contact, avec leurs réponses.
      //    Les messages de démo sont datés autour du 29/11/2026. On décale toutes les dates
      //    pour que le plus récent ait été reçu il y a 1 h : les écarts entre messages
      //    sont gardés (ex. « reçu il y a 3 jours », délais de réponse 24 h / 48 h).
      const plusRecent = Math.max(...messages.map((m) => new Date(m.dateCreation).getTime()));
      const decalage = Date.now() - 60 * 60 * 1000 - plusRecent;
      const decaler = (date: string) => new Date(new Date(date).getTime() + decalage);

      for (const m of messages) {
        await tx.message.create({
          data: {
            id: m.id, // on garde l'id de la démo
            nom: m.nom,
            telephone: m.telephone,
            email: m.email,
            adresse: m.adresse,
            message: m.message,
            statut: m.statut,
            dateCreation: decaler(m.dateCreation),
            // Les réponses sont créées en même temps, déjà reliées au message
            reponses: {
              create: m.reponses.map((r) => ({
                texte: r.texte,
                auteur: r.auteur,
                dateEnvoi: decaler(r.date),
              })),
            },
          },
        });
      }

      // 8. Les demandes d'étude (historique, notes, documents, devis) et le compteur « ET-2026 »
      //    (même fonction que scripts/charger-etudes-demo.ts)
      await creerEtudesDemo(tx);

      // 9. Les demandes de devis panier (lignes, historique, devis) et le compteur « DP-2026 »
      await creerDevisPanierDemo(tx);
    },
    { timeout: 30_000 }, // 30 s maximum pour toute la transaction
  );

  // Petit résumé dans le terminal
  // 10. Les paramètres : créés SEULEMENT s'ils n'existent pas encore.
  //    Ce ne sont pas des données de démo : relancer le seed ne doit pas effacer les vrais réglages.
  //    upsert avec « update: {} » = si la ligne existe, on n'y touche pas.
  await prisma.parametres.upsert({
    where: { id: "principal" },
    update: {},
    create: { id: "principal", ...PARAMETRES_DEFAUT },
  });

  console.log("✅ Base remplie :");
  console.log(`   ${await prisma.categorie.count()} catégories`);
  console.log(`   ${await prisma.marque.count()} marques`);
  console.log(`   ${await prisma.unite.count()} unités`);
  console.log(`   ${await prisma.produit.count()} produits`);
  console.log(`   ${await prisma.modele.count()} modèles`);
  console.log(`   ${await prisma.mouvementStock.count()} mouvements de stock`);
  console.log(`   ${await prisma.categorieProjet.count()} catégories de projets`);
  console.log(`   ${await prisma.projet.count()} projets`);
  console.log(`   ${await prisma.nouveaute.count()} nouveautés`);
  console.log(`   ${await prisma.message.count()} messages`);
  console.log(`   ${await prisma.reponseMessage.count()} réponses aux messages`);
  console.log(`   ${await prisma.etude.count()} demandes d'étude (${await prisma.devis.count({ where: { etudeId: { not: null } } })} avec un devis)`);
  console.log(`   ${await prisma.demandePanier.count()} demandes de devis panier (${await prisma.devis.count({ where: { demandePanierId: { not: null } } })} avec un devis)`);
  console.log(`   ${await prisma.parametres.count()} ligne de paramètres`);
}

// Renvoie l'id correspondant à un nom, ou arrête le seed avec un message clair
function trouverId(correspondance: Map<string, string>, nom: string, type: string) {
  const id = correspondance.get(nom);
  if (!id) {
    throw new Error(`${type} « ${nom} » absente des données de démo (prisma/demo).`);
  }
  return id;
}

main()
  .catch((erreur) => {
    console.error("❌ Seed interrompu :", erreur);
    process.exitCode = 1; // signale l'échec au terminal
  })
  .finally(() => prisma.$disconnect()); // ferme toujours la connexion à la fin
