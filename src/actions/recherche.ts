"use server"; // s'exécute SUR LE SERVEUR

/* ------------------------------------------------------------------
   Recherche globale (barre du haut), appelée 300 ms après la dernière touche.
   Lecture seulement : rien n'est modifié.
------------------------------------------------------------------ */

import { rechercherDansLaBase } from "@/lib/donnees/recherche";
import { adminDeLAction } from "@/lib/session";
import type { GroupeRecherche } from "@/types";

const TEXTE_MAX = 100; // une recherche plus longue n'a pas de sens

export type ReponseRecherche = { ok: true; groupes: GroupeRecherche[] } | { ok: false; erreur: string };

/**
 * Cherche le texte dans les 5 rubriques.
 * Session expirée : un message, PAS de redirection (l'admin est peut-être en train de taper ailleurs).
 */
export async function rechercherPartout(texte: string): Promise<ReponseRecherche> {
  if (!(await adminDeLAction())) {
    return { ok: false, erreur: "Votre session a expiré. Reconnectez-vous dans un autre onglet." };
  }
  if (typeof texte !== "string" || texte.length > TEXTE_MAX) {
    return { ok: false, erreur: `La recherche fait au plus ${TEXTE_MAX} caractères.` };
  }
  if (!texte.trim()) return { ok: true, groupes: [] }; // rien à chercher

  return { ok: true, groupes: await rechercherDansLaBase(texte) };
}
