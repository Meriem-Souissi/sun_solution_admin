import "server-only";

/* ------------------------------------------------------------------
   Échecs de mot de passe et blocage du compte.

   Partagé par la connexion et par « Mon compte » (mot de passe actuel) :
   les deux utilisent le MÊME compteur, donc 5 essais au total, pas 5 + 5.
------------------------------------------------------------------ */
import { prisma } from "@/lib/prisma";

const ESSAIS_MAX = 5; // échecs à la suite avant blocage
const DUREE_BLOCAGE = 15 * 60 * 1000; // 15 minutes, en millisecondes

/** Message « compte bloqué », ou null si le compte n'est pas bloqué en ce moment. */
export function messageBlocage(bloqueJusqua: Date | null): string | null {
  const reste = bloqueJusqua ? bloqueJusqua.getTime() - Date.now() : 0;
  if (reste <= 0) return null;
  const minutes = Math.ceil(reste / 60_000);
  return `Trop d'essais. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`;
}

/**
 * Enregistre un échec. Renvoie true si cet échec vient de BLOQUER le compte (5e échec).
 * increment : compte exact même si deux essais arrivent en même temps.
 */
export async function enregistrerEchec(adminId: string): Promise<boolean> {
  const apres = await prisma.admin.update({
    where: { id: adminId },
    data: { tentativesEchouees: { increment: 1 } },
    select: { tentativesEchouees: true },
  });
  if (apres.tentativesEchouees < ESSAIS_MAX) return false;

  // 5e échec : blocage, et le compteur repart de 0 pour après le blocage
  await prisma.admin.update({
    where: { id: adminId },
    data: { tentativesEchouees: 0, bloqueJusqua: new Date(Date.now() + DUREE_BLOCAGE) },
  });
  return true;
}

/** Bon mot de passe : compteur remis à zéro (seulement s'il y a quelque chose à effacer). */
export async function effacerEchecs(admin: { id: string; tentativesEchouees: number; bloqueJusqua: Date | null }) {
  if (admin.tentativesEchouees > 0 || admin.bloqueJusqua) {
    await prisma.admin.update({
      where: { id: admin.id },
      data: { tentativesEchouees: 0, bloqueJusqua: null },
    });
  }
}
