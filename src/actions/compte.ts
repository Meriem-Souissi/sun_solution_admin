"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions de la page « Mon compte ».

   Elles modifient TOUJOURS le compte connecté (lu dans la session),
   jamais un identifiant envoyé par le navigateur : impossible de modifier
   le compte de quelqu'un d'autre.

   Le mot de passe actuel est demandé pour changer l'e-mail ou le mot de passe.
   Un mauvais mot de passe actuel compte dans les MÊMES 5 essais que la connexion :
   au 5e, le compte est bloqué 15 minutes et TOUTES ses sessions sont supprimées.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { comparerMotDePasse, hasherMotDePasse } from "@/lib/motDePasse";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE, supprimerSessionCourante } from "@/lib/session";
import { effacerEchecs, enregistrerEchec, messageBlocage } from "@/lib/tentatives";
import {
  verifierChangementMotDePasse,
  verifierProfil,
  type DonneesMotDePasse,
  type DonneesProfil,
} from "@/lib/validationCompte";

/**
 * Résultat des actions de cette page.
 * champ : le champ sous lequel afficher l'erreur (sinon : notification rouge).
 * appareils : nombre d'autres appareils déconnectés.
 */
export type ResultatCompte =
  | { ok: true; appareils?: number }
  | { ok: false; erreur: string; champ?: "nom" | "email" | "actuel" | "nouveau" | "confirmation" };

/**
 * Vérifie le mot de passe actuel du compte connecté (compteur d'échecs partagé avec la connexion).
 * Renvoie null s'il est correct, sinon le résultat d'erreur à renvoyer au formulaire.
 * Au 5e échec : toutes les sessions sont supprimées et on part vers /connexion.
 */
async function controlerMotDePasseActuel(adminId: string, motDePasse: string): Promise<ResultatCompte | null> {
  const compte = await prisma.admin.findUnique({
    where: { id: adminId },
    select: { id: true, motDePasseHash: true, tentativesEchouees: true, bloqueJusqua: true },
  });
  if (!compte) return SESSION_EXPIREE; // compte supprimé entre-temps

  // Compte bloqué (trop d'essais) : rien n'est vérifié
  const blocage = messageBlocage(compte.bloqueJusqua);
  if (blocage) return { ok: false, erreur: blocage, champ: "actuel" };

  if (await comparerMotDePasse(motDePasse, compte.motDePasseHash)) {
    await effacerEchecs(compte);
    return null; // correct
  }

  if (await enregistrerEchec(compte.id)) {
    // 5e échec : quelqu'un essaie peut-être de deviner le mot de passe sur une session ouverte.
    // On déconnecte TOUS les appareils (et celui-ci : cookie supprimé), puis page de connexion.
    await prisma.session.deleteMany({ where: { adminId: compte.id } });
    await supprimerSessionCourante();
    redirect("/connexion"); // en dehors de tout try/catch
  }
  return { ok: false, erreur: "Mot de passe incorrect.", champ: "actuel" };
}

/**
 * Profil : nom et e-mail.
 * Le mot de passe actuel n'est demandé QUE si l'e-mail change (c'est l'identifiant de connexion).
 */
export async function modifierProfil(donnees: DonneesProfil, motDePasseActuel?: string): Promise<ResultatCompte> {
  // 1. Seul l'admin connecté peut modifier SON compte
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Revérifier les données (elles viennent du navigateur)
  const erreurs = verifierProfil(donnees);
  if (erreurs.nom) return { ok: false, erreur: erreurs.nom, champ: "nom" };
  if (erreurs.email) return { ok: false, erreur: erreurs.email, champ: "email" };
  const nom = donnees.nom.trim();
  const email = donnees.email.trim().toLowerCase(); // les e-mails sont enregistrés en minuscules

  // 3. Nouvel e-mail → mot de passe actuel obligatoire
  if (email !== admin.email) {
    if (typeof motDePasseActuel !== "string" || motDePasseActuel === "") {
      return { ok: false, erreur: "Saisissez votre mot de passe actuel pour changer l'e-mail.", champ: "actuel" };
    }
    const refus = await controlerMotDePasseActuel(admin.id, motDePasseActuel);
    if (refus) return refus;
  }

  // 4. Enregistrer
  try {
    await prisma.admin.update({ where: { id: admin.id }, data: { nom, email } });
  } catch (erreur) {
    // P2002 : l'adresse est déjà celle d'un autre compte (email est @unique)
    if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === "P2002") {
      return { ok: false, erreur: "Cette adresse est déjà utilisée par un autre compte.", champ: "email" };
    }
    throw erreur;
  }

  // 5. La barre du haut (dans le layout) affiche aussitôt le nouveau nom
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Changement de mot de passe. Cet appareil reste connecté,
 * TOUS LES AUTRES sont déconnectés (un cookie volé ne marche plus).
 */
export async function changerMotDePasse(donnees: DonneesMotDePasse): Promise<ResultatCompte> {
  // 1. Seul l'admin connecté peut modifier SON mot de passe
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Revérifier les données (champ par champ, dans l'ordre du formulaire)
  const erreurs = verifierChangementMotDePasse(donnees);
  for (const champ of ["actuel", "nouveau", "confirmation"] as const) {
    if (erreurs[champ]) return { ok: false, erreur: erreurs[champ], champ };
  }

  // 3. Mot de passe actuel
  const refus = await controlerMotDePasseActuel(admin.id, donnees.actuel);
  if (refus) return refus;

  // 4. Transaction : nouveau hash + suppression des AUTRES sessions, ou rien
  const motDePasseHash = await hasherMotDePasse(donnees.nouveau);
  const [, autres] = await prisma.$transaction([
    prisma.admin.update({ where: { id: admin.id }, data: { motDePasseHash } }),
    prisma.session.deleteMany({ where: { adminId: admin.id, id: { not: admin.sessionId } } }),
  ]);

  revalidatePath("/compte"); // le nombre d'appareils connectés change
  return { ok: true, appareils: autres.count };
}

/** Déconnecte tous les AUTRES appareils (cette session est gardée). */
export async function deconnecterAutresAppareils(): Promise<ResultatCompte> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  const autres = await prisma.session.deleteMany({
    where: { adminId: admin.id, id: { not: admin.sessionId } },
  });

  revalidatePath("/compte");
  return { ok: true, appareils: autres.count };
}
