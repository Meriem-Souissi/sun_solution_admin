/* ------------------------------------------------------------------
   Numéros de référence des demandes : « DP-2026-007 » (panier), « ET-2026-017 » (études).
   Le dernier numéro de chaque série est rangé dans la table compteurs_references.
   À appeler DANS une transaction : si l'enregistrement échoue ensuite,
   le compteur revient en arrière avec elle (pas de numéro perdu).
------------------------------------------------------------------ */
import type { Prisma } from "@/generated/prisma/client";

/** L'année à Tunis (le serveur peut être réglé en heure UTC : 1 h de décalage le 31 décembre). */
function anneeATunis() {
  return new Intl.DateTimeFormat("fr-FR", { year: "numeric", timeZone: "Africa/Tunis" }).format(new Date());
}

/**
 * Donne la référence suivante d'une série, ex. prochaineReference(tx, "DP") → « DP-2026-007 ».
 * PostgreSQL augmente le compteur en UNE opération (upsert + increment) :
 * deux demandes arrivées en même temps n'ont jamais le même numéro.
 * Nouvelle année → nouvelle série qui repart de 1 (« DP-2027-001 »).
 */
export async function prochaineReference(tx: Prisma.TransactionClient, prefixe: "DP" | "ET") {
  const serie = `${prefixe}-${anneeATunis()}`;
  const compteur = await tx.compteurReference.upsert({
    where: { nom: serie },
    create: { nom: serie, valeur: 1 },
    update: { valeur: { increment: 1 } },
  });
  // 3 chiffres au minimum : 7 → « 007 » (au-delà de 999 : « 1000 », sans problème)
  return `${serie}-${String(compteur.valeur).padStart(3, "0")}`;
}
