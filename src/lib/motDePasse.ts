/* ------------------------------------------------------------------
   Mots de passe des administrateurs : hash et vérification (bcrypt).

   Utilisé côté SERVEUR (connexion, Mon compte) et par les scripts du terminal.
   Les RÈGLES (longueur…) sont dans validationCompte.ts, qui part aussi dans le navigateur.
   ⚠️ Pas de « server-only » ici : ce paquet bloque tout import en dehors de Next,
   et les scripts du terminal tournent en dehors de Next.
------------------------------------------------------------------ */
import bcrypt from "bcryptjs";

// Coût de bcrypt : chaque +1 double le temps de calcul (12 ≈ 0,3 s).
// Assez lent pour décourager les essais en série, assez rapide pour une connexion.
const COUT_BCRYPT = 12;

/** Calcule le hash à enregistrer dans la base (jamais le mot de passe lui-même). */
export function hasherMotDePasse(motDePasse: string) {
  return bcrypt.hash(motDePasse, COUT_BCRYPT);
}

/** Compare un mot de passe saisi au hash enregistré. */
export function comparerMotDePasse(motDePasse: string, hash: string) {
  return bcrypt.compare(motDePasse, hash);
}
