"use server"; // s'exécute SUR LE SERVEUR

/* ------------------------------------------------------------------
   Actualisation automatique du menu (pastilles + cloche « À traiter »).
   Appelée par AdminShell toutes les 2 minutes quand l'onglet est visible :
   une demande arrivée entre-temps (site public, autre admin) apparaît sans recharger la page.
   Lecture seulement : rien n'est modifié.
------------------------------------------------------------------ */

import { lireDonneesMenu } from "@/lib/donnees/aTraiter";
import { adminDeLAction } from "@/lib/session";
import type { DonneesMenu } from "@/types";

/**
 * Les données du menu, ou null si la session a expiré.
 * Pas de redirection vers /connexion : l'admin est peut-être en train de taper
 * (un devis, une réponse) et ne doit rien perdre à cause d'une lecture en arrière-plan.
 */
export async function actualiserMenu(): Promise<DonneesMenu | null> {
  if (!(await adminDeLAction())) return null;
  return lireDonneesMenu();
}
