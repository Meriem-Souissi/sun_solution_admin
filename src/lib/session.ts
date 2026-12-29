import "server-only";

/* ------------------------------------------------------------------
   Sessions de connexion (côté serveur uniquement).

   Principe :
   - le navigateur garde un JETON aléatoire dans un cookie httpOnly ;
   - la base garde seulement l'EMPREINTE (SHA-256) de ce jeton, dans la table « sessions » ;
   - c'est la BASE qui décide : une session supprimée ou expirée est refusée,
     même si le cookie existe encore.
------------------------------------------------------------------ */
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { NOM_COOKIE_SESSION } from "@/lib/connexion";
import { prisma } from "@/lib/prisma";

const HEURE = 60 * 60 * 1000; // en millisecondes
const JOUR = 24 * HEURE;

// Durée d'une session dans la base
export const DUREE_SESSION_LONGUE = 7 * JOUR; // « Se souvenir de moi » coché
export const DUREE_SESSION_COURTE = 12 * HEURE; // case décochée

// Session « Se souvenir de moi » prolongée seulement s'il lui reste moins de 6 jours :
// on écrit donc dans la base au plus une fois par jour, pas à chaque clic.
const SEUIL_PROLONGATION = 6 * JOUR;

// Durée du cookie « Se souvenir de moi » (en SECONDES, comme le demande maxAge).
// Au-delà, il faut se reconnecter, même en visitant l'admin tous les jours.
const DUREE_COOKIE_LONG = 30 * 24 * 60 * 60;

/** Empreinte SHA-256 d'un jeton : c'est elle (et jamais le jeton) qui est enregistrée. */
function empreinte(jeton: string) {
  return createHash("sha256").update(jeton).digest("hex");
}

/**
 * Crée une session pour cet admin et pose le cookie.
 * À appeler seulement dans une Server Action (on ne peut pas écrire un cookie ailleurs).
 */
export async function creerSession(adminId: string, seSouvenir: boolean) {
  // 32 octets aléatoires : impossible à deviner
  const jeton = randomBytes(32).toString("base64url");
  const duree = seSouvenir ? DUREE_SESSION_LONGUE : DUREE_SESSION_COURTE;

  await prisma.session.create({
    data: {
      jetonHash: empreinte(jeton),
      adminId,
      seSouvenir,
      expireLe: new Date(Date.now() + duree),
    },
  });

  (await cookies()).set(NOM_COOKIE_SESSION, jeton, {
    httpOnly: true, // JavaScript ne peut pas le lire (protection contre le vol par XSS)
    secure: process.env.NODE_ENV === "production", // HTTPS seulement, en production
    sameSite: "lax", // pas envoyé par les formulaires d'autres sites
    path: "/",
    // undefined = « cookie de session » : effacé à la fermeture du navigateur
    maxAge: seSouvenir ? DUREE_COOKIE_LONG : undefined,
  });
}

/**
 * L'admin connecté (lu dans le cookie puis vérifié dans la base), ou null.
 * cache() : un seul aller-retour vers la base par requête, même si on l'appelle plusieurs fois.
 */
export const adminConnecte = cache(async () => {
  const jeton = (await cookies()).get(NOM_COOKIE_SESSION)?.value;
  if (!jeton) return null;

  const session = await prisma.session.findUnique({
    where: { jetonHash: empreinte(jeton) },
    select: {
      id: true,
      expireLe: true,
      seSouvenir: true,
      admin: { select: { id: true, nom: true, email: true } },
    },
  });

  // Session inconnue (supprimée, ou faux cookie) ou expirée → pas connecté
  const maintenant = Date.now();
  if (!session || session.expireLe.getTime() <= maintenant) return null;

  // « Se souvenir de moi » : l'admin est actif, on repousse l'expiration à 7 jours
  // (updateMany : ne plante pas si la session vient d'être supprimée par une déconnexion)
  if (session.seSouvenir && session.expireLe.getTime() - maintenant < SEUIL_PROLONGATION) {
    await prisma.session.updateMany({
      where: { id: session.id },
      data: { expireLe: new Date(maintenant + DUREE_SESSION_LONGUE) },
    });
  }

  return { ...session.admin, sessionId: session.id };
});

/**
 * Contrôle des PAGES et des LECTURES de données (src/lib/donnees/*) :
 * renvoie l'admin connecté, ou envoie vers /connexion.
 * ⚠️ redirect() « lance » une erreur spéciale : ne pas appeler dans un try/catch.
 */
export async function verifierSession() {
  const admin = await adminConnecte();
  if (!admin) redirect("/connexion");
  return admin;
}

/**
 * Contrôle des SERVER ACTIONS et des routes d'API : renvoie l'admin connecté, ou null.
 * Pas de redirection ici : l'action renvoie SESSION_EXPIREE, et le formulaire
 * garde la saisie de l'admin (une redirection la ferait perdre).
 */
export async function adminDeLAction() {
  return adminConnecte();
}

/** Nombre d'AUTRES appareils connectés à ce compte (sessions non expirées, sauf celle-ci). */
export async function compterAutresSessions() {
  const admin = await verifierSession();
  return prisma.session.count({
    where: { adminId: admin.id, id: { not: admin.sessionId }, expireLe: { gt: new Date() } },
  });
}

/** Réponse des Server Actions quand la session n'est plus valide. */
export const SESSION_EXPIREE = {
  ok: false,
  erreur: "Votre session a expiré. Reconnectez-vous dans un autre onglet, puis réessayez.",
} as const;

/**
 * Déconnexion de CET appareil : supprime la ligne de la session et le cookie.
 * À appeler seulement dans une Server Action.
 */
export async function supprimerSessionCourante() {
  const magasin = await cookies();
  const jeton = magasin.get(NOM_COOKIE_SESSION)?.value;

  // deleteMany : ne plante pas si la ligne n'existe déjà plus
  if (jeton) await prisma.session.deleteMany({ where: { jetonHash: empreinte(jeton) } });
  magasin.delete(NOM_COOKIE_SESSION);
}
