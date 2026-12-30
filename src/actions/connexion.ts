"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions de connexion et de déconnexion.

   Avec motDePasseOublie.ts, ce sont les SEULES actions accessibles sans être connecté
   (il faut bien pouvoir se connecter !).
------------------------------------------------------------------ */

import { redirect } from "next/navigation";
import type { ResultatAction } from "@/actions/equipements";
import { cheminSuiteSur } from "@/lib/connexion";
import { comparerMotDePasse } from "@/lib/motDePasse";
import { prisma } from "@/lib/prisma";
import { creerSession, supprimerSessionCourante } from "@/lib/session";
import { effacerEchecs, enregistrerEchec, messageBlocage } from "@/lib/tentatives";
import { estEmailValide } from "@/lib/validationCompte";

// Toujours le même message : on ne dit pas si c'est l'e-mail ou le mot de passe qui est faux
// (sinon on révélerait quelles adresses ont un compte).
const MESSAGE_INCORRECT = "E-mail ou mot de passe incorrect.";

// Hash bcrypt d'un mot de passe aléatoire que personne ne connaît.
// Quand l'e-mail n'existe pas, on le compare quand même (sans résultat possible) :
// la réponse prend alors le même temps (~0,3 s) que pour un vrai compte, et ne trahit rien.
const HASH_FICTIF = "$2b$12$kCWBjEcX8ee.WIfG/0C0T.8HYahY9aDUJh7ejGenWzUbsw7zuN3BG";

/**
 * Connexion. Si tout est bon : crée la session puis redirige (la fonction ne « revient » pas).
 * Sinon : renvoie { ok: false, erreur } pour l'afficher sous le formulaire.
 */
export async function seConnecter(
  email: unknown,
  motDePasse: unknown,
  seSouvenir: unknown,
  suite: unknown,
): Promise<ResultatAction> {
  // 1. Vérifier le format (les données viennent du navigateur)
  if (!estEmailValide(email)) return { ok: false, erreur: "Veuillez saisir une adresse e-mail valide." };
  if (typeof motDePasse !== "string" || motDePasse === "") {
    return { ok: false, erreur: "Veuillez saisir votre mot de passe." };
  }
  if (motDePasse.length > 200) return { ok: false, erreur: MESSAGE_INCORRECT }; // trop long : forcément faux

  // 2. Chercher le compte (les e-mails sont enregistrés en minuscules)
  const admin = await prisma.admin.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, motDePasseHash: true, tentativesEchouees: true, bloqueJusqua: true },
  });

  // 3. Compte bloqué après trop d'échecs ? (même le bon mot de passe est refusé)
  const blocage = messageBlocage(admin?.bloqueJusqua ?? null);
  if (blocage) return { ok: false, erreur: blocage };

  // 4. Comparer le mot de passe (avec le hash fictif si le compte n'existe pas)
  const correct = await comparerMotDePasse(motDePasse, admin?.motDePasseHash ?? HASH_FICTIF);
  if (!admin) return { ok: false, erreur: MESSAGE_INCORRECT };

  if (!correct) {
    // +1 échec ; au 5e : blocage de 15 minutes (compteur partagé avec « Mon compte »)
    const bloque = await enregistrerEchec(admin.id);
    return { ok: false, erreur: bloque ? "Trop d'essais. Réessayez dans 15 minutes." : MESSAGE_INCORRECT };
  }

  // 5. Bon mot de passe : compteur remis à zéro (si besoin) et ménage des sessions expirées
  await effacerEchecs(admin);
  await prisma.session.deleteMany({ where: { adminId: admin.id, expireLe: { lte: new Date() } } });

  // 6. Nouvelle session + cookie, puis retour sur la page demandée au départ.
  // redirect() est appelé en dehors de tout try/catch (il fonctionne en « lançant » une erreur spéciale).
  await creerSession(admin.id, seSouvenir === true);
  redirect(cheminSuiteSur(suite));
}

/** Déconnexion de cet appareil : supprime la session (base + cookie) puis renvoie vers /connexion. */
export async function seDeconnecter() {
  await supprimerSessionCourante();
  redirect("/connexion");
}
