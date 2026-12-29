import "server-only"; // la clé secrète ne doit JAMAIS partir dans le navigateur

import { v2 as cloudinary } from "cloudinary";

/*
  Configuration de Cloudinary (stockage des images et des fiches techniques).
  Les 3 valeurs viennent du fichier .env.

  Utilisation, dans le code serveur seulement :
    import { cloudinary, DOSSIERS } from "@/lib/cloudinary";
*/

// Pendant « next build », ce fichier est ouvert sans être utilisé (même règle que prisma.ts)
const pendantLeBuild = process.env.NEXT_PHASE === "phase-production-build";

if (
  !pendantLeBuild &&
  (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET)
) {
  throw new Error("Variables Cloudinary manquantes : vérifiez CLOUDINARY_... dans le fichier .env");
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true, // adresses en https://
});

/**
 * Dossiers de rangement sur Cloudinary, et formats acceptés dans chacun.
 * Le navigateur choisit le TYPE (« image » ou « fiche »), jamais le dossier lui-même.
 */
export const DOSSIERS = {
  image: { dossier: "sun-solution/equipements/images", formats: "jpg,jpeg,png,webp" },
  fiche: { dossier: "sun-solution/equipements/fiches", formats: "pdf" },
  projet: { dossier: "sun-solution/projets", formats: "jpg,jpeg,png,webp" }, // photos des réalisations
  nouveaute: { dossier: "sun-solution/nouveautes", formats: "jpg,jpeg,png,webp" }, // images du carrousel
  // Documents PDF ouverts par le bouton d'une nouveauté. Dossier À CÔTÉ (pas dans « nouveautes/ ») :
  // sinon un PDF passerait la vérification des images (même début d'identifiant).
  documentNouveaute: { dossier: "sun-solution/nouveautes-documents", formats: "pdf" },
} as const;

export type TypeFichier = keyof typeof DOSSIERS; // "image" | "fiche" | "projet" | "nouveaute" | "documentNouveaute"

/**
 * Supprime des fichiers de Cloudinary (anciens fichiers remplacés, ou fichiers d'un produit supprimé).
 * Les valeurs vides (null, undefined) sont ignorées.
 * Un échec n'est PAS bloquant : la base est déjà à jour, le fichier reste simplement
 * inutilisé sur Cloudinary (le détail est écrit dans le terminal).
 */
export async function supprimerFichiersCloudinary(publicIds: (string | null | undefined)[]) {
  for (const publicId of publicIds) {
    if (!publicId) continue;
    try {
      await cloudinary.uploader.destroy(publicId, { invalidate: true }); // invalidate : vide aussi le cache
    } catch (erreur) {
      console.error(`Cloudinary : suppression impossible de « ${publicId} » :`, erreur);
    }
  }
}

export { cloudinary };
