/* ------------------------------------------------------------------
   Règles du suivi d'une demande d'étude (statut, visite technique, notes).

   Partagées par la fiche (navigateur, pour un message immédiat)
   et par les Server Actions (serveur, la vérification qui compte).
------------------------------------------------------------------ */
import { ETUDE_STATUTS } from "@/lib/statuts";
import type { EtudeStatut } from "@/types";

export const NOTE_MAX = 2_000; // caractères

// Visite technique : de 1 an avant à 2 ans après aujourd'hui
// (date passée autorisée pour noter une visite déjà faite ; au-delà : sûrement une faute de frappe)
const JOUR = 24 * 60 * 60 * 1000;
const VISITE_AVANT_MAX = 365 * JOUR;
const VISITE_APRES_MAX = 2 * 365 * JOUR;

/** Vrai si la valeur est un des 9 statuts d'étude. */
export function estStatutEtude(statut: unknown): statut is EtudeStatut {
  return typeof statut === "string" && Object.keys(ETUDE_STATUTS).includes(statut);
}

/** Vérifie la date de visite (texte ISO). Renvoie un message d'erreur, ou null si elle est acceptée. */
export function verifierDateVisite(iso: unknown, maintenant = new Date()): string | null {
  if (typeof iso !== "string") return "Date de visite invalide.";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date de visite invalide.";

  const ecart = date.getTime() - maintenant.getTime();
  if (ecart < -VISITE_AVANT_MAX) return "La visite ne peut pas dater de plus d'un an.";
  if (ecart > VISITE_APRES_MAX) return "La visite ne peut pas être prévue à plus de 2 ans.";
  return null;
}

/** Vérifie une note interne. Renvoie un message d'erreur, ou null si elle est acceptée. */
export function verifierNote(texte: unknown): string | null {
  if (typeof texte !== "string" || texte.trim() === "") return "Écrivez la note avant de l'ajouter.";
  if (texte.trim().length > NOTE_MAX) return `La note est trop longue (${NOTE_MAX} caractères maximum).`;
  return null;
}
