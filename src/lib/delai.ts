import type { Tone } from "@/types";

/*
  Délai de réponse aux messages de contact.
  Le site promet : « Réponse sous 48h ouvrées ».
  (Version simple : on compte les heures réelles, week-ends compris.)
*/

export const DELAI_REPONSE_HEURES = 48;

/**
 * Renvoie le texte et la couleur de la pastille « temps restant pour répondre ».
 * À utiliser seulement pour les messages qui attendent une réponse (non lus ou lus).
 */
export function delaiReponse(
  dateMessage: string,
  maintenant: Date,
): { label: string; tone: Tone } {
  const heuresEcoulees = (maintenant.getTime() - new Date(dateMessage).getTime()) / 3_600_000;
  const heuresRestantes = Math.round(DELAI_REPONSE_HEURES - heuresEcoulees);

  if (heuresRestantes <= 0) {
    return { label: "En retard (+48h)", tone: "danger" };
  }
  if (heuresRestantes <= 24) {
    return { label: `Reste ${heuresRestantes} h`, tone: "gold" };
  }
  return { label: `Reste ${heuresRestantes} h`, tone: "info" };
}
