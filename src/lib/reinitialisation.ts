import "server-only";

/* ------------------------------------------------------------------
   « Mot de passe oublié » : les liens envoyés par e-mail.

   Même principe que les sessions (session.ts) :
   - l'e-mail contient un JETON aléatoire (dans le lien) ;
   - la base garde seulement son EMPREINTE (SHA-256), table « reinitialisations_mot_de_passe » ;
   - le lien est valable 30 minutes, une seule fois.
------------------------------------------------------------------ */
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const DUREE_LIEN_MINUTES = 30;
export const DEMANDES_MAX_PAR_HEURE = 3; // par compte

export const LIEN_INVALIDE =
  "Ce lien n'est plus valable : il a expiré, il a déjà servi, ou une demande plus récente l'a remplacé.";

/** Empreinte SHA-256 d'un jeton : c'est elle (et jamais le jeton) qui est enregistrée. */
export function empreinteJeton(jeton: string) {
  return createHash("sha256").update(jeton).digest("hex");
}

/** Nouveau jeton : 32 octets aléatoires, écrits avec des caractères sûrs pour une adresse web. */
export function nouveauJeton() {
  return randomBytes(32).toString("base64url");
}

/** Vrai si la valeur a la forme d'un jeton (évite de chercher n'importe quoi dans la base). */
export function estJetonBienForme(jeton: unknown): jeton is string {
  return typeof jeton === "string" && /^[A-Za-z0-9_-]{43}$/.test(jeton);
}

/**
 * La demande correspondant à ce jeton, si le lien est encore valable
 * (existe, pas expiré, pas annulé par une demande plus récente), sinon null.
 */
export async function trouverDemandeValide(jeton: unknown) {
  if (!estJetonBienForme(jeton)) return null;
  return prisma.reinitialisationMotDePasse.findFirst({
    where: { jetonHash: empreinteJeton(jeton), expireLe: { gt: new Date() } },
    select: { adminId: true, admin: { select: { nom: true, email: true } } },
  });
}
