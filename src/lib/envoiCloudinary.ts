/* ------------------------------------------------------------------
   Envoi d'un fichier sur Cloudinary, DEPUIS LE NAVIGATEUR.

   1. On demande une signature à notre serveur (/api/cloudinary/signature)
   2. On envoie le fichier + la signature directement à Cloudinary
   3. Cloudinary renvoie l'adresse du fichier et son identifiant

   Le fichier ne passe pas par notre serveur (plus rapide).
   La clé secrète, elle, reste sur le serveur : on ne reçoit que la signature.
------------------------------------------------------------------ */

/** Ce que Cloudinary renvoie après un envoi réussi. */
export type FichierEnvoye = {
  url: string; // adresse publique du fichier (https://res.cloudinary.com/...)
  publicId: string; // identifiant Cloudinary (pour le remplacer ou le supprimer plus tard)
};

// Tailles maximales (le plan gratuit de Cloudinary refuse au-delà de 10 Mo)
const TAILLE_MAX = {
  image: 5 * 1024 * 1024, // 5 Mo (image d'un produit)
  fiche: 10 * 1024 * 1024, // 10 Mo (fiche technique PDF)
  projet: 5 * 1024 * 1024, // 5 Mo (photo d'un projet)
  nouveaute: 5 * 1024 * 1024, // 5 Mo (image d'une nouveauté)
  documentNouveaute: 10 * 1024 * 1024, // 10 Mo (document PDF ouvert par le bouton d'une nouveauté)
};

/** Types d'envoi acceptés par /api/cloudinary/signature. */
export type TypeEnvoi = keyof typeof TAILLE_MAX; // "image" | "fiche" | "projet" | "nouveaute" | "documentNouveaute"

/**
 * Envoie un fichier sur Cloudinary et renvoie son adresse et son identifiant.
 * En cas de problème, lance une erreur avec un message en français (à afficher dans un toast).
 */
export async function envoyerVersCloudinary(fichier: File, type: TypeEnvoi): Promise<FichierEnvoye> {
  // 0. Taille vérifiée avant l'envoi (évite d'attendre pour rien)
  if (fichier.size > TAILLE_MAX[type]) {
    const maxMo = TAILLE_MAX[type] / 1024 / 1024;
    throw new Error(`« ${fichier.name} » est trop lourd : ${maxMo} Mo maximum.`);
  }

  // 1. Demander la signature à notre serveur (Route Handler)
  const reponseSignature = await fetch("/api/cloudinary/signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type }),
  });
  // 401 : session expirée → ne pas conseiller d'actualiser (la saisie serait perdue)
  if (reponseSignature.status === 401) {
    throw new Error("Votre session a expiré. Reconnectez-vous dans un autre onglet, puis réessayez.");
  }
  if (!reponseSignature.ok) {
    throw new Error("Autorisation d'envoi refusée. Actualisez la page et réessayez.");
  }
  const signature = await reponseSignature.json();

  // 2. Envoyer le fichier à Cloudinary, avec EXACTEMENT les paramètres signés
  const formulaire = new FormData();
  formulaire.append("file", fichier);
  formulaire.append("api_key", signature.apiKey);
  formulaire.append("timestamp", String(signature.timestamp));
  formulaire.append("signature", signature.signature);
  formulaire.append("folder", signature.folder);
  formulaire.append("allowed_formats", signature.allowedFormats);

  // « image/upload » : Cloudinary range aussi les PDF dans les images (aperçu possible)
  const reponseEnvoi = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`, {
    method: "POST",
    body: formulaire,
  });
  const resultat = await reponseEnvoi.json();

  if (!reponseEnvoi.ok) {
    console.error("Cloudinary :", resultat.error?.message); // détail technique (en anglais) pour le développeur
    throw new Error(`L'envoi de « ${fichier.name} » a échoué. Vérifiez le format du fichier et réessayez.`);
  }

  // 3. Adresse et identifiant du fichier sur Cloudinary
  return { url: resultat.secure_url, publicId: resultat.public_id };
}
