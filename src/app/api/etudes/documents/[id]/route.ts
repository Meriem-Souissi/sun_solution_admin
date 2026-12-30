/* ------------------------------------------------------------------
   GET /api/etudes/documents/[id] : ouvre un document joint à une étude
   (bouton « Ouvrir » de la fiche, dans un nouvel onglet).

   Le fichier est PRIVÉ sur Cloudinary : il passe par l'admin, qui vérifie
   la connexion à CHAQUE ouverture. L'adresse Cloudinary ne sort jamais du serveur :
   copier l'adresse de l'onglet ne donne rien à quelqu'un qui n'est pas connecté.
------------------------------------------------------------------ */
import { type FormatDocument, TYPES_MIME, telechargerDocument } from "@/lib/documentsEtude";
import { prisma } from "@/lib/prisma";
import { adminDeLAction } from "@/lib/session";

export async function GET(_requete: Request, { params }: { params: Promise<{ id: string }> }) {
  // 1. Seul un admin connecté peut ouvrir un document
  if (!(await adminDeLAction())) {
    return new Response("Session expirée : reconnectez-vous.", { status: 401 });
  }

  // 2. Le document (un document fictif de la démo n'a pas de fichier)
  const { id } = await params;
  const document =
    id.length <= 100
      ? await prisma.documentEtude.findUnique({ where: { id }, select: { nom: true, fichier: true, format: true } })
      : null;
  if (!document?.fichier || !document.format) {
    return new Response("Document introuvable.", { status: 404 });
  }

  // 3. Le fichier, récupéré sur Cloudinary
  const fichier = await telechargerDocument(document.fichier);
  if (!fichier?.body) {
    return new Response("Document momentanément indisponible. Réessayez dans un instant.", { status: 502 });
  }

  // 4. Envoyé au navigateur, qui l'affiche (PDF ou image) dans l'onglet
  return new Response(fichier.body, {
    headers: {
      "Content-Type": TYPES_MIME[document.format as FormatDocument],
      // « inline » : affiché dans l'onglet ; le nom est utilisé si on l'enregistre
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(document.nom)}`,
      "Cache-Control": "private, no-store", // jamais gardé dans un cache partagé
      "X-Content-Type-Options": "nosniff", // le navigateur respecte le type annoncé
    },
  });
}
