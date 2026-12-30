/*
  Ajoute les 16 demandes d'étude de démo à une base EXISTANTE, sans rien effacer.

  Lancement :  npx tsx scripts/charger-etudes-demo.ts

  Pourquoi pas « npx prisma db seed » ? Le seed commence par VIDER les tables
  (équipements, projets, nouveautés…) : il effacerait les vraies données.
  Ce script, lui, n'ajoute que les études, et SEULEMENT si la table est vide :
  le relancer ne crée jamais de doublons.
*/
import { creerEtudesDemo } from "../prisma/demo/etudesDemo";
import { prisma, terminer } from "./outils-admin";

async function main() {
  const existantes = await prisma.etude.count();
  if (existantes > 0) {
    console.log(`\nLa base contient déjà ${existantes} demande(s) d'étude : rien n'a été ajouté.\n`);
    return;
  }

  // Transaction : si une étude échoue, aucune n'est ajoutée
  const nombre = await prisma.$transaction((tx) => creerEtudesDemo(tx), { timeout: 30_000 });

  const compteur = await prisma.compteurReference.findMany({ where: { nom: { startsWith: "ET-" } } });
  console.log(`\n✅ ${nombre} demandes d'étude ajoutées (${await prisma.devis.count()} avec un devis).`);
  for (const c of compteur) console.log(`   Prochaine référence : ${c.nom}-${String(c.valeur + 1).padStart(3, "0")}`);
  console.log();
}

main()
  .catch((erreur) => {
    console.error(`\n❌ ${erreur instanceof Error ? erreur.message : erreur}\n`);
    process.exitCode = 1;
  })
  .finally(terminer);
