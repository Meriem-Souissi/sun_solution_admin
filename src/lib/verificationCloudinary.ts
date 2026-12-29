/* ------------------------------------------------------------------
   Vérification d'un fichier envoyé sur Cloudinary par le navigateur.
   Utilisée par les Server Actions des produits, des projets et des nouveautés.

   ⚠️ Rangée ici (et pas dans un fichier "use server") : dans un fichier
   "use server", chaque fonction exportée devient une Server Action
   que n'importe qui peut appeler. Une simple vérification n'a rien à y faire.
------------------------------------------------------------------ */
import "server-only"; // utilise la configuration du serveur (nom du compte Cloudinary)

import { DOSSIERS, type TypeFichier } from "@/lib/cloudinary";

/**
 * Vérifie qu'un fichier envoyé vient bien de NOTRE compte Cloudinary et du bon dossier.
 * Sans cette vérification, on pourrait enregistrer n'importe quelle image d'Internet.
 * Renvoie un message d'erreur, ou null si tout va bien (ou s'il n'y a pas de nouveau fichier).
 */
export function verifierFichierEnvoye(fichier: unknown, type: TypeFichier): string | null {
  if (fichier === undefined) return null; // pas de nouveau fichier : rien à vérifier

  const { url, publicId } = (fichier ?? {}) as { url?: unknown; publicId?: unknown };
  const debutAdresse = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
  const dossier = `${DOSSIERS[type].dossier}/`;

  if (
    typeof url !== "string" ||
    typeof publicId !== "string" ||
    !url.startsWith(debutAdresse) || // vient bien de notre compte
    !publicId.startsWith(dossier) || // est bien rangé dans le bon dossier
    !url.includes(publicId) // l'adresse correspond bien à cet identifiant
  ) {
    if (type === "fiche") return "Fiche technique invalide. Déposez-la à nouveau.";
    if (type === "documentNouveaute") return "Document invalide. Déposez-le à nouveau.";
    return type === "projet" ? "Photo invalide. Déposez-la à nouveau." : "Image invalide. Déposez-la à nouveau.";
  }
  return null;
}
