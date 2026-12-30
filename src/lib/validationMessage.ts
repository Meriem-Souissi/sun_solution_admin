/* ------------------------------------------------------------------
   Règles d'un message du formulaire « Contactez-nous » du site public.

   Vérifiées par l'admin (route /api/site/messages) : c'est la seule vérification
   qui compte, car tout ce qui vient d'Internet peut être modifié.
   Le site public applique les mêmes longueurs maximum (maxLength) pour le confort.
------------------------------------------------------------------ */
import { estEmailValide } from "./validationCompte";

export const NOM_MAX = 100;
export const ADRESSE_MAX = 200;
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 3_000;

// Téléphone : chiffres, espaces, +, -, points et parenthèses ; entre 8 et 15 chiffres
// (8 chiffres en Tunisie, plus l'indicatif +216 ou un indicatif étranger)
const TELEPHONE_CARACTERES = /^[0-9+\-.() ]+$/;

/** Champs du formulaire, une fois nettoyés (espaces retirés au début et à la fin). */
export type DonneesMessage = {
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  message: string;
};

/** Erreurs par champ : { telephone: "Numéro de téléphone invalide." }. Vide = tout est bon. */
export type ErreursMessage = Partial<Record<keyof DonneesMessage, string>>;

/** Lit un champ reçu : une chaîne sans espaces autour, ou "" si ce n'est pas du texte. */
export function texte(valeur: unknown) {
  return typeof valeur === "string" ? valeur.trim() : "";
}

/** Règle du téléphone, partagée avec les demandes du panier : le message d'erreur, ou undefined si c'est bon. */
export function erreurTelephone(telephone: string) {
  const chiffres = telephone.replace(/\D/g, "").length;
  if (telephone === "") return "Indiquez votre numéro de téléphone.";
  if (!TELEPHONE_CARACTERES.test(telephone) || chiffres < 8 || chiffres > 15) return "Numéro de téléphone invalide.";
  return undefined;
}

/**
 * Vérifie les champs reçus.
 * Renvoie les données nettoyées et les erreurs (un message par champ refusé).
 */
export function verifierMessage(recu: unknown): { donnees: DonneesMessage; erreurs: ErreursMessage } {
  const r = (recu ?? {}) as Record<string, unknown>;
  const donnees: DonneesMessage = {
    nom: texte(r.nom),
    telephone: texte(r.telephone),
    email: texte(r.email).toLowerCase(),
    adresse: texte(r.adresse),
    message: texte(r.message),
  };

  const erreurs: ErreursMessage = {};

  if (donnees.nom === "") erreurs.nom = "Indiquez votre nom.";
  else if (donnees.nom.length > NOM_MAX) erreurs.nom = `${NOM_MAX} caractères maximum.`;
  // Le nom est repris dans le sujet de l'e-mail de notification : une seule ligne
  else if (/[\r\n]/.test(donnees.nom)) erreurs.nom = "Le nom doit tenir sur une ligne.";

  const telephone = erreurTelephone(donnees.telephone);
  if (telephone) erreurs.telephone = telephone;

  if (donnees.email === "") erreurs.email = "Indiquez votre adresse e-mail.";
  else if (!estEmailValide(donnees.email)) erreurs.email = "Adresse e-mail invalide.";

  if (donnees.adresse === "") erreurs.adresse = "Indiquez votre adresse.";
  else if (donnees.adresse.length > ADRESSE_MAX) erreurs.adresse = `${ADRESSE_MAX} caractères maximum.`;

  if (donnees.message.length < MESSAGE_MIN) {
    erreurs.message = `Votre message est trop court (${MESSAGE_MIN} caractères minimum).`;
  } else if (donnees.message.length > MESSAGE_MAX) {
    erreurs.message = `Votre message est trop long (${MESSAGE_MAX} caractères maximum).`;
  }

  return { donnees, erreurs };
}
