/*
  Ajoute les 6 demandes de devis panier de démo à une base EXISTANTE, sans rien effacer.

  Lancement :  npx tsx scripts/charger-devis-panier-demo.ts

  Pourquoi pas « npx prisma db seed » ? Le seed commence par VIDER les tables
  (équipements, projets, nouveautés…) : il effacerait les vraies données.
  Ce script, lui, n'ajoute que les demandes panier, et SEULEMENT si la table est vide :
  le relancer ne crée jamais de doublons.
*/
import { creerDevisPanierDemo } from "../prisma/demo/devisPanierDemo";
import { prisma, terminer } from "./outils-admin";

async function main() {
  const existantes = await prisma.demandePanier.count();
  if (existantes > 0) {
    console.log(`\nLa base contient déjà ${existantes} demande(s) panier : rien n'a été ajouté.\n`);
    return;
  }

  // Transaction : si une demande échoue, aucune n'est ajoutée
  const nombre = await prisma.$transaction((tx) => creerDevisPanierDemo(tx), { timeout: 30_000 });

  const avecDevis = await prisma.devis.count({ where: { demandePanierId: { not: null } } });
  const compteur = await prisma.compteurReference.findMany({ where: { nom: { startsWith: "DP-" } } });
  console.log(`\n✅ ${nombre} demandes panier ajoutées (${avecDevis} avec un devis).`);
  for (const c of compteur) console.log(`   Prochaine référence : ${c.nom}-${String(c.valeur + 1).padStart(3, "0")}`);
  console.log();
}

main()
  .catch((erreur) => {
    console.error(`\n❌ ${erreur instanceof Error ? erreur.message : erreur}\n`);
    process.exitCode = 1;
  })
  .finally(terminer);
