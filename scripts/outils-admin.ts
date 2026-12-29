/*
  Outils partagés par les scripts du terminal des comptes administrateurs
  (creer-admin.ts et mot-de-passe-admin.ts).

  Ces scripts tournent en dehors de Next (avec tsx) : ils créent donc leur propre
  client Prisma, comme le seed, au lieu d'importer src/lib/prisma.ts.
*/
import "dotenv/config"; // charge DATABASE_URL depuis le fichier .env

import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

// Quand « masque » vaut true, ce qui est tapé n'est PAS affiché (pour les mots de passe).
// readline écrit l'écho des touches dans « sortie » : on le laisse passer ou non.
let masque = false;
const sortie = new Writable({
  write(morceau, _encodage, suite) {
    if (!masque) process.stdout.write(morceau);
    suite();
  },
});

const lecteur = createInterface({ input: process.stdin, output: sortie, terminal: process.stdin.isTTY });

/** Pose une question et renvoie la réponse (espaces retirés au début et à la fin). */
export async function demander(question: string) {
  return (await lecteur.question(question)).trim();
}

/** Pose une question SANS afficher ce qui est tapé (mot de passe). La réponse n'est pas modifiée. */
export async function demanderSecret(question: string) {
  process.stdout.write(question); // la question est affichée…
  masque = true; // …mais pas la saisie
  try {
    return await lecteur.question("");
  } finally {
    masque = false;
    process.stdout.write("\n"); // la touche Entrée n'a pas été affichée : on passe à la ligne
  }
}

/** À appeler à la fin du script : ferme le clavier et la connexion à la base. */
export async function terminer() {
  lecteur.close();
  await prisma.$disconnect();
}
