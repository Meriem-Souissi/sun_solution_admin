/* ------------------------------------------------------------------
   Proxy (le nouveau nom du « middleware » dans Next 16) :
   s'exécute AVANT chaque page.

   C'est un PREMIER FILTRE, rapide : il regarde seulement si le cookie de session
   existe, sans lire la base (la doc de Next le déconseille ici, car le Proxy tourne
   sur chaque requête, même les préchargements de liens).
   Le VRAI contrôle (session présente dans la base et non expirée) est fait
   par adminConnecte() dans les pages et les actions.
------------------------------------------------------------------ */
import { NextResponse, type NextRequest } from "next/server";
import { NOM_COOKIE_SESSION } from "@/lib/connexion";

// Pages ouvertes SANS être connecté : la connexion, et le lien « Mot de passe oublié »
const PAGES_PUBLIQUES = ["/connexion", "/reinitialiser"];

export function proxy(requete: NextRequest) {
  const { pathname, search } = requete.nextUrl;

  // Pas de cookie et pas sur une page publique → page de connexion,
  // en retenant la page demandée (?suite=) pour y revenir après la connexion.
  if (!requete.cookies.has(NOM_COOKIE_SESSION) && !PAGES_PUBLIQUES.includes(pathname)) {
    const url = new URL("/connexion", requete.url);
    if (pathname !== "/") url.searchParams.set("suite", pathname + search);
    return NextResponse.redirect(url);
  }

  // ⚠️ On NE renvoie PAS de /connexion vers / quand un cookie existe : un cookie peut
  // être périmé, et cela ferait une boucle /connexion ↔ /. C'est la page /connexion
  // qui vérifie la session dans la base et redirige si elle est valide.
  return NextResponse.next();
}

export const config = {
  // Le Proxy tourne partout SAUF sur :
  // - /api : les routes d'API répondent elles-mêmes 401 (une redirection vers une page n'a pas de sens) ;
  // - les fichiers internes de Next (_next/static, _next/image) et le favicon ;
  // - les fichiers du dossier public (tout chemin qui finit par une extension : .jpg, .png, .pdf…),
  //   sinon la page de connexion n'aurait plus son logo ni sa photo.
  matcher: ["/((?!api/|_next/static/|_next/image|favicon\\.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
