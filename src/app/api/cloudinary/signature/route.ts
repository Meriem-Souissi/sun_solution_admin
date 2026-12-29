/* ------------------------------------------------------------------
   POST /api/cloudinary/signature
   Donne au navigateur une « autorisation d'envoi » (signature) pour
   envoyer UN fichier directement sur Cloudinary.

   Corps de la requête (JSON) : { "type": "image" }, { "type": "fiche" }, { "type": "projet" }, { "type": "nouveaute" } ou { "type": "documentNouveaute" }
   Réponse : { signature, timestamp, apiKey, cloudName, folder, allowedFormats }

   La clé secrète sert à calculer la signature, mais n'est jamais envoyée.
------------------------------------------------------------------ */
import { cloudinary, DOSSIERS, type TypeFichier } from "@/lib/cloudinary";
import { adminDeLAction } from "@/lib/session";

export async function POST(request: Request) {
  // 1. Seul l'admin connecté peut envoyer des fichiers sur Cloudinary.
  //    401 = « non authentifié » (une route d'API répond un code, elle ne redirige pas vers une page)
  if (!(await adminDeLAction())) {
    return Response.json({ erreur: "Session expirée : reconnectez-vous." }, { status: 401 });
  }

  // 2. Lire et vérifier le corps de la requête
  let corps: unknown;
  try {
    corps = await request.json();
  } catch {
    return Response.json({ erreur: "Le corps de la requête doit être du JSON." }, { status: 400 });
  }

  const type = (corps as { type?: unknown } | null)?.type;
  // Seulement les types connus (Object.hasOwn : « toString » ou « __proto__ » ne passent pas)
  if (typeof type !== "string" || !Object.hasOwn(DOSSIERS, type)) {
    return Response.json({ erreur: "« type » inconnu." }, { status: 400 });
  }

  // 3. Paramètres de l'envoi : c'est LE SERVEUR qui choisit le dossier et les formats
  const { dossier, formats } = DOSSIERS[type as TypeFichier];
  const timestamp = Math.round(Date.now() / 1000); // en secondes ; Cloudinary refuse une signature de plus d'1 heure

  // 4. Signature calculée avec la clé secrète.
  //    Le navigateur devra envoyer EXACTEMENT ces paramètres à Cloudinary,
  //    sinon Cloudinary refuse le fichier (on ne peut donc pas changer de dossier ni de format).
  const parametres = { timestamp, folder: dossier, allowed_formats: formats };
  const signature = cloudinary.utils.api_sign_request(parametres, process.env.CLOUDINARY_API_SECRET as string);

  // 5. Réponse (rien de secret dedans)
  return Response.json({
    signature,
    timestamp,
    apiKey: process.env.CLOUDINARY_API_KEY,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    folder: dossier,
    allowedFormats: formats,
  });
}
