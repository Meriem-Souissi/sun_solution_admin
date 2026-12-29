/* ------------------------------------------------------------------
   Envoi d'e-mails (Nodemailer + un serveur SMTP).

   Une seule fonction pour tout le projet : envoyerEmail().
   Elle sera utilisée par la réponse aux clients (M4), la notification
   des nouveaux messages (M5) et le mot de passe oublié (M6).

   Le serveur SMTP (le « bureau de poste ») est réglé dans le fichier .env :
     SMTP_HOST, SMTP_PORT, SMTP_UTILISATEUR, SMTP_MOT_DE_PASSE, EMAIL_EXPEDITEUR
   Changer de service (Gmail → Topnet → Brevo) = changer ces lignes, sans toucher au code.
   ⚠️ Jamais de NEXT_PUBLIC_ devant ces noms : le mot de passe resterait visible dans le navigateur.

   Sécurité pendant le développement : EMAIL_REDIRECTION_DEV (facultatif, sur le PC seulement).
   Si cette ligne existe, TOUS les e-mails partent vers cette adresse, au lieu du vrai destinataire
   (les messages de démo ont des adresses qui ont l'air réelles). Ignorée en production.

   Pas de « import "server-only" » ici : le script « npm run email:test » (hors de Next)
   utilise aussi ce fichier. Il ne doit être importé QUE par du code serveur
   (Server Actions, src/lib/donnees, scripts), jamais par un composant "use client".
------------------------------------------------------------------ */
import nodemailer from "nodemailer";
import { estEmailValide } from "./validationCompte"; // chemin relatif : le script du terminal l'importe aussi

/** Ce qu'il faut pour envoyer un e-mail. */
export type DonneesEmail = {
  a: string; // adresse du destinataire
  sujet: string;
  texte: string; // texte simple (pas de HTML) : sûr et lisible partout
  repondreA?: string; // adresse utilisée si le destinataire clique « Répondre » (facultatif)
};

/** Résultat de l'envoi : même forme que les Server Actions. */
export type ResultatEnvoi = { ok: true } | { ok: false; erreur: string };

// Limites de taille (un e-mail de l'admin reste court)
const SUJET_MAX = 200;
const TEXTE_MAX = 20_000;

/**
 * Lit les réglages SMTP du fichier .env.
 * Renvoie null s'il en manque un (le nom des lignes manquantes est écrit dans le terminal,
 * jamais leur valeur).
 */
function lireConfiguration() {
  const config = {
    hote: process.env.SMTP_HOST?.trim() ?? "",
    port: Number(process.env.SMTP_PORT),
    utilisateur: process.env.SMTP_UTILISATEUR?.trim() ?? "",
    motDePasse: process.env.SMTP_MOT_DE_PASSE ?? "",
    expediteur: process.env.EMAIL_EXPEDITEUR?.trim() ?? "",
  };

  const manquants = [
    !config.hote && "SMTP_HOST",
    !(Number.isInteger(config.port) && config.port > 0) && "SMTP_PORT",
    !config.utilisateur && "SMTP_UTILISATEUR",
    !config.motDePasse && "SMTP_MOT_DE_PASSE",
    !config.expediteur && "EMAIL_EXPEDITEUR",
  ].filter(Boolean);

  if (manquants.length > 0) {
    console.error(`Envoi d'e-mails : lignes manquantes ou invalides dans .env → ${manquants.join(", ")}`);
    return null;
  }
  return config;
}

/**
 * Adresse de redirection de développement (EMAIL_REDIRECTION_DEV), ou null.
 * En production (next start), elle est TOUJOURS ignorée : même oubliée dans le .env
 * du serveur, elle ne peut pas détourner les e-mails des vrais clients.
 */
function lireRedirection(): { adresse: string } | { erreur: string } | null {
  const adresse = process.env.EMAIL_REDIRECTION_DEV?.trim();
  if (!adresse || process.env.NODE_ENV === "production") return null;
  // Adresse mal écrite : on préfère NE RIEN envoyer plutôt que d'écrire au vrai destinataire
  if (!estEmailValide(adresse)) return { erreur: "EMAIL_REDIRECTION_DEV (fichier .env) n'est pas une adresse valide." };
  return { adresse };
}

/**
 * Traduit une erreur de Nodemailer en message clair.
 * Le détail technique complet est écrit dans le terminal du serveur.
 */
function messageErreur(erreur: unknown): string {
  const { code, message } = (erreur ?? {}) as { code?: string; message?: string };

  // Certificat du serveur non valide (expiré, faux…) : Nodemailer le signale comme
  // une erreur de connexion (ESOCKET), mais c'est bien un problème de chiffrement
  if (message?.includes("certificate")) {
    return "la connexion chiffrée avec le serveur d'envoi a échoué (certificat du serveur non valide).";
  }

  switch (code) {
    case "EAUTH": // identifiant ou mot de passe refusé par le serveur SMTP
    case "ENOAUTH":
      return "le serveur d'envoi a refusé l'identifiant ou le mot de passe (réglages SMTP du fichier .env).";
    case "ECONNECTION": // serveur introuvable, injoignable ou trop lent
    case "ETIMEDOUT":
    case "ESOCKET":
    case "EDNS":
      return "le serveur d'envoi ne répond pas. Réessayez dans un instant.";
    case "ETLS": // la connexion chiffrée n'a pas pu être établie (mot de passe jamais envoyé en clair)
    case "EREQUIRETLS":
      return "la connexion chiffrée avec le serveur d'envoi a échoué (réglages SMTP du fichier .env).";
    case "EENVELOPE": // adresse du destinataire refusée
      return "l'adresse du destinataire a été refusée.";
    default:
      return "erreur inattendue du serveur d'envoi.";
  }
}

/**
 * Envoie un e-mail en texte simple.
 * Ne lance jamais d'erreur : renvoie { ok: true } ou { ok: false, erreur }.
 */
export async function envoyerEmail(donnees: DonneesEmail): Promise<ResultatEnvoi> {
  // 1. Vérifier les données (elles peuvent venir d'un formulaire)
  const sujet = donnees.sujet?.trim() ?? "";
  const texte = donnees.texte?.trim() ?? "";
  if (!estEmailValide(donnees.a)) {
    return { ok: false, erreur: "Adresse du destinataire invalide." };
  }
  if (donnees.repondreA !== undefined && !estEmailValide(donnees.repondreA)) {
    return { ok: false, erreur: "Adresse de réponse invalide." };
  }
  // Un sujet ne peut pas contenir de retour à la ligne (il ne doit pas « déborder » sur les autres en-têtes)
  if (sujet === "" || sujet.length > SUJET_MAX || /[\r\n]/.test(sujet)) {
    return { ok: false, erreur: `Le sujet est obligatoire (${SUJET_MAX} caractères maximum, sur une ligne).` };
  }
  if (texte === "" || texte.length > TEXTE_MAX) {
    return { ok: false, erreur: `Le texte est obligatoire (${TEXTE_MAX} caractères maximum).` };
  }

  // 2. Lire les réglages du serveur SMTP
  const config = lireConfiguration();
  if (!config) {
    return { ok: false, erreur: "L'envoi d'e-mails n'est pas encore configuré sur le serveur." };
  }

  // 3. Développement : redirection éventuelle vers l'adresse de test.
  //    Le sujet garde la trace du vrai destinataire : « [TEST → client@…] Sujet ».
  let destinataire = donnees.a.trim();
  let sujetFinal = sujet;
  const redirection = lireRedirection();
  if (redirection && "erreur" in redirection) {
    return { ok: false, erreur: redirection.erreur };
  }
  if (redirection) {
    sujetFinal = `[TEST → ${destinataire}] ${sujet}`;
    destinataire = redirection.adresse;
    console.log(`E-mail redirigé (développement) : ${donnees.a.trim()} → ${destinataire}`);
  }

  // 4. Préparer la connexion au « bureau de poste »
  const transporteur = nodemailer.createTransport({
    host: config.hote,
    port: config.port,
    // Port 465 : connexion chiffrée dès le début.
    // Autres ports (587) : la connexion DOIT passer en chiffré (STARTTLS) avant d'envoyer
    // le mot de passe, sinon l'envoi est refusé (requireTLS).
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    auth: { user: config.utilisateur, pass: config.motDePasse },
    // On n'attend pas indéfiniment un serveur qui ne répond pas
    connectionTimeout: 10_000, // 10 s pour se connecter
    greetingTimeout: 10_000, // 10 s pour le « bonjour » du serveur
    socketTimeout: 20_000, // 20 s sans réponse pendant l'envoi
  });

  // 5. Envoyer
  try {
    await transporteur.sendMail({
      from: config.expediteur, // ex. « Sun Solution <adresse@gmail.com> »
      to: destinataire,
      replyTo: donnees.repondreA?.trim(),
      subject: sujetFinal,
      text: texte,
    });
    return { ok: true };
  } catch (erreur) {
    console.error("envoyerEmail :", erreur);
    return { ok: false, erreur: `L'e-mail n'a pas pu être envoyé : ${messageErreur(erreur)}` };
  } finally {
    transporteur.close(); // ferme la connexion au serveur SMTP
  }
}
