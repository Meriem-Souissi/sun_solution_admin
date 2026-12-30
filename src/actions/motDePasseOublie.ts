"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions « Mot de passe oublié » (accessibles SANS être connecté,
   comme la connexion).

   1. demanderLienReinitialisation : envoie un lien par e-mail (30 min, une seule fois)
   2. reinitialiserMotDePasse      : enregistre le nouveau mot de passe choisi via ce lien
------------------------------------------------------------------ */
import { after } from "next/server";
import type { ResultatAction } from "@/actions/equipements";
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { hasherMotDePasse } from "@/lib/motDePasse";
import { prisma } from "@/lib/prisma";
import {
  DEMANDES_MAX_PAR_HEURE,
  DUREE_LIEN_MINUTES,
  empreinteJeton,
  estJetonBienForme,
  LIEN_INVALIDE,
  nouveauJeton,
  trouverDemandeValide,
} from "@/lib/reinitialisation";
import { estEmailValide, verifierNouveauMotDePasse } from "@/lib/validationCompte";

const MINUTE = 60 * 1000; // en millisecondes
const VERROU_REINITIALISATION = 7003; // numéro du verrou PostgreSQL « compter puis créer »

/* ==================================================================
   1. Demander un lien
   ================================================================== */

/**
 * Répond TOUJOURS « ok » quand l'adresse a un format valide, que le compte existe ou non :
 * sinon, n'importe qui pourrait découvrir les adresses des admins.
 * Tout le travail (recherche du compte, lien, e-mail) se fait APRÈS la réponse (after) :
 * le temps de réponse est donc le même dans les deux cas, et ne trahit rien non plus.
 */
export async function demanderLienReinitialisation(email: unknown): Promise<ResultatAction> {
  if (!estEmailValide(email)) return { ok: false, erreur: "Veuillez saisir une adresse e-mail valide." };

  const adresse = email.trim().toLowerCase(); // les e-mails sont enregistrés en minuscules
  after(() => envoyerLien(adresse));
  return { ok: true };
}

/** Crée le lien et l'envoie (appelé après la réponse : les erreurs vont dans le terminal). */
async function envoyerLien(email: string) {
  try {
    // L'adresse du lien vient du .env, JAMAIS de la requête :
    // un pirate ne peut donc pas faire envoyer un lien qui pointe vers son propre site.
    const urlAdmin = process.env.URL_ADMIN?.trim().replace(/\/+$/, "");
    if (!urlAdmin) {
      console.error("Mot de passe oublié : URL_ADMIN manque dans le fichier .env, aucun lien envoyé.");
      return;
    }

    const admin = await prisma.admin.findUnique({ where: { email }, select: { id: true, nom: true, email: true } });
    if (!admin) return; // adresse inconnue : rien à envoyer

    const jeton = nouveauJeton();

    // Transaction avec verrou : deux demandes simultanées ne peuvent pas dépasser la limite ensemble
    const creee = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_REINITIALISATION})`;
      const maintenant = new Date();

      // Limite : 3 demandes par heure pour ce compte
      const recentes = await tx.reinitialisationMotDePasse.count({
        where: { adminId: admin.id, dateCreation: { gte: new Date(maintenant.getTime() - 60 * MINUTE) } },
      });
      if (recentes >= DEMANDES_MAX_PAR_HEURE) return false;

      // Ménage : les demandes de plus de 24 h ne servent plus à rien
      await tx.reinitialisationMotDePasse.deleteMany({
        where: { adminId: admin.id, dateCreation: { lt: new Date(maintenant.getTime() - 24 * 60 * MINUTE) } },
      });
      // Les liens encore valables sont annulés : seul le DERNIER e-mail fonctionne
      await tx.reinitialisationMotDePasse.updateMany({
        where: { adminId: admin.id, expireLe: { gt: maintenant } },
        data: { expireLe: maintenant },
      });
      await tx.reinitialisationMotDePasse.create({
        data: {
          jetonHash: empreinteJeton(jeton),
          adminId: admin.id,
          expireLe: new Date(maintenant.getTime() + DUREE_LIEN_MINUTES * MINUTE),
        },
      });
      return true;
    });

    if (!creee) {
      console.warn(`Mot de passe oublié : plus de ${DEMANDES_MAX_PAR_HEURE} demandes en une heure pour ce compte, aucun e-mail envoyé.`);
      return;
    }

    const lien = `${urlAdmin}/reinitialiser?jeton=${jeton}`;
    const envoi = await envoyerEmail({
      a: admin.email,
      sujet: "Réinitialiser votre mot de passe — Sun Solution",
      texte:
        `Bonjour ${admin.nom},\n\n` +
        `Une demande de nouveau mot de passe a été faite pour votre compte de l'espace admin Sun Solution.\n\n` +
        `Pour choisir un nouveau mot de passe, ouvrez ce lien (valable ${DUREE_LIEN_MINUTES} minutes, une seule fois) :\n` +
        `${lien}\n\n` +
        `Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste valable.`,
    });
    if (!envoi.ok) console.error(`Mot de passe oublié : ${envoi.erreur}`);
  } catch (erreur) {
    console.error("Mot de passe oublié :", erreur);
  }
}

/* ==================================================================
   2. Enregistrer le nouveau mot de passe
   ================================================================== */

export type ResultatReinitialisation =
  | { ok: true }
  | { ok: false; erreur: string; champ?: "nouveau" | "confirmation"; lienInvalide?: boolean };

/**
 * Vérifie le lien et les deux champs, puis, d'un seul bloc (transaction) :
 * nouveau mot de passe, compte débloqué, TOUS les appareils déconnectés, lien utilisé.
 * Pas de connexion automatique : l'admin se reconnecte avec son nouveau mot de passe.
 */
export async function reinitialiserMotDePasse(
  jeton: unknown,
  nouveau: unknown,
  confirmation: unknown,
): Promise<ResultatReinitialisation> {
  // 1. Le lien est-il encore valable ?
  if (!estJetonBienForme(jeton)) return { ok: false, erreur: LIEN_INVALIDE, lienInvalide: true };
  const demande = await trouverDemandeValide(jeton);
  if (!demande) return { ok: false, erreur: LIEN_INVALIDE, lienInvalide: true };

  // 2. Les règles du mot de passe (les mêmes que dans « Mon compte »)
  const erreurNouveau = verifierNouveauMotDePasse(nouveau);
  if (erreurNouveau) return { ok: false, erreur: erreurNouveau, champ: "nouveau" };
  if (confirmation !== nouveau) {
    return { ok: false, erreur: "Les deux mots de passe ne sont pas identiques.", champ: "confirmation" };
  }

  // 3. Le hash (environ 0,3 s), calculé AVANT la transaction pour qu'elle reste courte
  const motDePasseHash = await hasherMotDePasse(nouveau as string);

  // 4. Tout ou rien. Le lien est supprimé EN PREMIER : si deux envois arrivent en même temps
  //    avec le même lien, un seul trouve la ligne à supprimer, l'autre est refusé.
  const fait = await prisma.$transaction(async (tx) => {
    const utilise = await tx.reinitialisationMotDePasse.deleteMany({
      where: { jetonHash: empreinteJeton(jeton), expireLe: { gt: new Date() } },
    });
    if (utilise.count === 0) return false;

    await tx.admin.update({
      where: { id: demande.adminId },
      data: { motDePasseHash, tentativesEchouees: 0, bloqueJusqua: null },
    });
    await tx.session.deleteMany({ where: { adminId: demande.adminId } }); // tous les appareils
    await tx.reinitialisationMotDePasse.deleteMany({ where: { adminId: demande.adminId } }); // autres liens
    return true;
  });
  if (!fait) return { ok: false, erreur: LIEN_INVALIDE, lienInvalide: true };

  // 5. E-mail de confirmation, après la réponse : si ce n'était pas lui, l'admin est prévenu
  after(() => envoyerConfirmation(demande.admin));
  return { ok: true };
}

/** « Votre mot de passe a été modifié » (les erreurs vont dans le terminal). */
async function envoyerConfirmation(admin: { nom: string; email: string }) {
  try {
    const envoi = await envoyerEmail({
      a: admin.email,
      sujet: "Votre mot de passe a été modifié — Sun Solution",
      texte:
        `Bonjour ${admin.nom},\n\n` +
        `Le mot de passe de votre compte de l'espace admin Sun Solution a été modifié le ${formatDateTime(new Date().toISOString())}.\n` +
        `Tous les appareils connectés à votre compte ont été déconnectés.\n\n` +
        `Si vous n'êtes pas à l'origine de ce changement, prévenez immédiatement le responsable technique de Sun Solution.`,
    });
    if (!envoi.ok) console.error(`Confirmation de mot de passe : ${envoi.erreur}`);
  } catch (erreur) {
    console.error("Confirmation de mot de passe :", erreur);
  }
}
