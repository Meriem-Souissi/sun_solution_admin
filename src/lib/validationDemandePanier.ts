/* ------------------------------------------------------------------
   Règles d'une demande de devis envoyée depuis le PANIER du site public.

   Vérifiées par l'admin (route /api/site/devis-panier) : c'est la seule vérification
   qui compte, car le panier vient du navigateur du visiteur (localStorage),
   qui peut être modifié à la main.
   Ici : les champs et la FORME des articles (nom, quantité entière, nombre d'articles).
   Que chaque article existe vraiment dans le catalogue est vérifié ensuite par la route (base).
------------------------------------------------------------------ */
import type { Reception } from "@/types";
import { estEmailValide } from "./validationCompte";
import { ADRESSE_MAX, MESSAGE_MAX, NOM_MAX, erreurTelephone, texte } from "./validationMessage";

export const ARTICLES_MAX = 50; // lignes différentes dans un panier
export const QUANTITE_MAX = 10_000; // par ligne (même limite que le panier du site)
const PRODUIT_MAX = 200; // longueur d'un nom de produit reçu

/** Une demande panier, une fois nettoyée. */
export type DonneesDemandePanier = {
  nom: string;
  telephone: string;
  email: string;
  reception: Reception;
  adresse: string | null; // null pour un retrait en atelier
  message: string | null; // « Précisions » : facultatif
  lignes: { produit: string; quantite: number }[];
};

/** Erreurs par champ. « lignes » = problème dans le panier lui-même. Vide = tout est bon. */
export type ErreursDemandePanier = Partial<
  Record<"nom" | "telephone" | "email" | "reception" | "adresse" | "message" | "lignes", string>
>;

/**
 * Vérifie la demande reçue.
 * Renvoie les données nettoyées et les erreurs (un message par champ refusé).
 */
export function verifierDemandePanier(recu: unknown): {
  donnees: DonneesDemandePanier;
  erreurs: ErreursDemandePanier;
} {
  const r = (recu ?? {}) as Record<string, unknown>;
  const erreurs: ErreursDemandePanier = {};

  // --- Coordonnées : mêmes règles que le formulaire de contact ---
  const nom = texte(r.nom);
  if (nom === "") erreurs.nom = "Indiquez votre nom.";
  else if (nom.length > NOM_MAX) erreurs.nom = `${NOM_MAX} caractères maximum.`;
  // Le nom est repris dans le sujet de l'e-mail de notification : une seule ligne
  else if (/[\r\n]/.test(nom)) erreurs.nom = "Le nom doit tenir sur une ligne.";

  const telephone = texte(r.telephone);
  const erreurTel = erreurTelephone(telephone);
  if (erreurTel) erreurs.telephone = erreurTel;

  const email = texte(r.email).toLowerCase();
  if (email === "") erreurs.email = "Indiquez votre adresse e-mail.";
  else if (!estEmailValide(email)) erreurs.email = "Adresse e-mail invalide.";

  // --- Réception : l'adresse n'est demandée QUE pour une livraison ---
  const reception: Reception = r.reception === "retrait" ? "retrait" : "livraison";
  if (r.reception !== "livraison" && r.reception !== "retrait") {
    erreurs.reception = "Choisissez la livraison ou le retrait en atelier.";
  }
  let adresse: string | null = null;
  if (reception === "livraison") {
    adresse = texte(r.adresse);
    if (adresse === "") erreurs.adresse = "Indiquez l'adresse de livraison.";
    else if (adresse.length > ADRESSE_MAX) erreurs.adresse = `${ADRESSE_MAX} caractères maximum.`;
  }
  // Retrait : une adresse éventuellement reçue est ignorée (règle de la base : pas d'adresse)

  // --- Précisions (facultatif) ---
  const message = texte(r.message);
  if (message.length > MESSAGE_MAX) erreurs.message = `${MESSAGE_MAX} caractères maximum.`;

  // --- Les articles du panier ---
  const lignes: DonneesDemandePanier["lignes"] = [];
  if (!Array.isArray(r.lignes) || r.lignes.length === 0) {
    erreurs.lignes = "Votre panier est vide.";
  } else if (r.lignes.length > ARTICLES_MAX) {
    erreurs.lignes = `${ARTICLES_MAX} produits différents au maximum par demande.`;
  } else {
    for (const brut of r.lignes) {
      const l = (brut ?? {}) as Record<string, unknown>;
      const produit = texte(l.produit);
      const quantite = l.quantite;
      if (produit === "" || produit.length > PRODUIT_MAX) {
        erreurs.lignes = "Un produit du panier est invalide.";
        break;
      }
      if (typeof quantite !== "number" || !Number.isInteger(quantite) || quantite < 1 || quantite > QUANTITE_MAX) {
        erreurs.lignes = `Quantité invalide pour « ${produit} » (entre 1 et ${QUANTITE_MAX}).`;
        break;
      }
      // Le même produit deux fois : on additionne les quantités (une seule ligne)
      const deja = lignes.find((x) => x.produit.toLowerCase() === produit.toLowerCase());
      if (deja) deja.quantite = Math.min(QUANTITE_MAX, deja.quantite + quantite);
      else lignes.push({ produit, quantite });
    }
  }

  return {
    donnees: { nom, telephone, email, reception, adresse, message: message || null, lignes },
    erreurs,
  };
}
