/* ------------------------------------------------------------------
   Connexion : petites règles partagées par proxy.ts, la page /connexion
   et les Server Actions. Rien de secret ici.
------------------------------------------------------------------ */

/** Nom du cookie qui contient le jeton de session. */
export const NOM_COOKIE_SESSION = "session_admin";

/**
 * Page où revenir après la connexion (paramètre « ?suite= »).
 * Seul un chemin INTERNE est accepté, sinon on va au tableau de bord : un lien piégé
 * « /connexion?suite=https://site-pirate.com » ne doit pas renvoyer vers un autre site.
 */
export function cheminSuiteSur(suite: unknown): string {
  if (typeof suite !== "string" || suite.length > 500) return "/";
  // Doit commencer par UN seul « / » (« //site.com » = autre site pour le navigateur)
  if (!suite.startsWith("/") || suite.startsWith("//")) return "/";
  // Pas d'antislash (« /\site.com » est compris comme « //site.com ») ni de caractère de contrôle
  if (/[\\\u0000-\u001f\u007f]/.test(suite)) return "/";
  // Revenir sur /connexion après s'être connecté n'aurait pas de sens
  if (suite === "/connexion" || suite.startsWith("/connexion?") || suite.startsWith("/connexion/")) return "/";
  return suite;
}
