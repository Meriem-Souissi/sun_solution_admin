import "server-only"; // ce fichier ne doit JAMAIS être envoyé au navigateur (erreur de build sinon)

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/*
  Connexion unique à la base de données PostgreSQL.

  Utilisation, dans le code serveur seulement
  (Server Components, Server Actions, Route Handlers) :

    import { prisma } from "@/lib/prisma";
    const produits = await prisma.produit.findMany();
*/

// 1. L'adresse de la base vient du fichier .env (chargé automatiquement par Next)
const adresse = process.env.DATABASE_URL;

// Pendant « next build », Next ouvre ce fichier pour analyser les pages,
// mais ne lit jamais la base : on ne bloque donc pas le build (ex. sur Vercel, sans .env)
const pendantLeBuild = process.env.NEXT_PHASE === "phase-production-build";

if (!adresse && !pendantLeBuild) {
  throw new Error("DATABASE_URL est manquante : vérifiez le fichier .env");
}

// 2. Crée le client Prisma, branché sur PostgreSQL grâce à l'adaptateur « pg »
function creerClient() {
  const adaptateur = new PrismaPg({
    connectionString: adresse,
    connectionTimeoutMillis: 5_000, // abandonne après 5 s si la base ne répond pas (sinon : attente infinie)
  });
  return new PrismaClient({ adapter: adaptateur });
}

// 3. Un seul client pour toute l'application.
//    En développement, Next recharge les fichiers à chaque modification :
//    sans cette astuce, chaque rechargement ouvrirait de nouvelles connexions
//    jusqu'à saturer PostgreSQL. On range donc le client dans « globalThis »,
//    qui survit aux rechargements.
const globalPourPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalPourPrisma.prisma ?? creerClient();

if (process.env.NODE_ENV !== "production") {
  globalPourPrisma.prisma = prisma;
}
