/* ------------------------------------------------------------------
   Outils communs aux routes du SITE PUBLIC : celles qui reçoivent ses formulaires
   (/api/site/messages, /api/site/devis-panier, /api/site/etudes)
   et celles qui lui donnent le catalogue (/api/site/catalogue)
   et le contenu (/api/site/contenu : projets, nouveautés, coordonnées, chiffres).
   Ces routes n'ont pas de cookie de session : c'est la clé secrète
   CLE_API_SITE_PUBLIC (partagée avec le site public) qui les protège.
------------------------------------------------------------------ */
import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const DELAI_MIN_MS = 3_000; // un humain met plus de 3 s à remplir un formulaire

/** Raccourci : réponse JSON avec un code HTTP. */
export function repondre(statut: number, corps: object) {
  return Response.json(corps, { status: statut });
}

/**
 * Vérifie la clé secrète envoyée par le site public (en-tête « x-cle-api »).
 * Renvoie la clé si tout va bien, ou la réponse d'erreur à renvoyer tout de suite.
 */
export function verifierCle(requete: Request, route: string): { cle: string } | { reponse: Response } {
  const cle = process.env.CLE_API_SITE_PUBLIC;
  if (!cle) {
    console.error(`${route} : CLE_API_SITE_PUBLIC manque dans le fichier .env`);
    return { reponse: repondre(503, { ok: false, erreur: "Service non configuré." }) };
  }
  // Comparaison en temps constant (la durée ne révèle pas combien de caractères sont justes).
  // On compare les empreintes SHA-256 : elles ont toujours la même longueur.
  const recue = createHash("sha256").update(requete.headers.get("x-cle-api") ?? "").digest();
  const attendue = createHash("sha256").update(cle).digest();
  if (!timingSafeEqual(recue, attendue)) {
    return { reponse: repondre(401, { ok: false, erreur: "Accès refusé." }) };
  }
  return { cle };
}

/**
 * Lit le corps JSON de la requête, en refusant les envois démesurés.
 * Renvoie l'objet reçu, ou la réponse d'erreur à renvoyer tout de suite.
 */
export async function lireCorps(
  requete: Request,
  tailleMax: number,
): Promise<{ corps: Record<string, unknown> } | { reponse: Response }> {
  const brut = await requete.text();
  if (brut.length > tailleMax) {
    return { reponse: repondre(413, { ok: false, erreur: "Envoi trop volumineux." }) };
  }
  try {
    const corps: unknown = JSON.parse(brut);
    if (typeof corps === "object" && corps !== null && !Array.isArray(corps)) {
      return { corps: corps as Record<string, unknown> };
    }
  } catch {
    // JSON illisible : même réponse que ci-dessous
  }
  return { reponse: repondre(400, { ok: false, erreur: "Requête invalide." }) };
}

/**
 * Lit un envoi « multipart/form-data » (des réponses ET des fichiers), en refusant les envois démesurés.
 * Le corps est lu morceau par morceau en comptant les octets : la taille annoncée par
 * l'en-tête Content-Length peut manquer ou mentir, le comptage non.
 * Renvoie le formulaire reçu, ou la réponse d'erreur à renvoyer tout de suite.
 */
export async function lireFormulaire(
  requete: Request,
  tailleMax: number, // en octets
): Promise<{ formulaire: FormData } | { reponse: Response }> {
  const typeContenu = requete.headers.get("content-type") ?? "";
  if (!typeContenu.startsWith("multipart/form-data") || !requete.body) {
    return { reponse: repondre(400, { ok: false, erreur: "Requête invalide." }) };
  }
  const tropGros = { reponse: repondre(413, { ok: false, erreur: "Envoi trop volumineux." }) };

  // 1. Taille annoncée : refus immédiat, sans rien lire
  if (Number(requete.headers.get("content-length")) > tailleMax) return tropGros;

  // 2. Lecture en comptant : on s'arrête dès que la limite est dépassée
  const morceaux: Uint8Array[] = [];
  let total = 0;
  const lecteur = requete.body.getReader();
  while (true) {
    const { done, value } = await lecteur.read();
    if (done) break;
    total += value.byteLength;
    if (total > tailleMax) {
      await lecteur.cancel(); // on arrête de recevoir la suite
      return tropGros;
    }
    morceaux.push(value);
  }

  // 3. Découpage en champs (textes et fichiers)
  try {
    const formulaire = await new Response(Buffer.concat(morceaux), {
      headers: { "content-type": typeContenu },
    }).formData();
    return { formulaire };
  } catch {
    return { reponse: repondre(400, { ok: false, erreur: "Requête invalide." }) };
  }
}

/**
 * Robot probable : champ caché « siteWeb » rempli (pot de miel),
 * ou formulaire envoyé en moins de 3 s. Renvoie la raison, ou null pour un humain.
 */
export function raisonRobot(corps: Record<string, unknown>): string | null {
  if (typeof corps.siteWeb === "string" && corps.siteWeb.trim() !== "") return "champ caché rempli";
  const duree = Number(corps.dureeMs);
  if (!Number.isFinite(duree) || duree < DELAI_MIN_MS) return `envoyé en ${duree} ms`;
  return null;
}

/**
 * Empreinte de l'adresse IP du visiteur (transmise par le site public).
 * HMAC avec la clé secrète : impossible de retrouver l'IP à partir de l'empreinte.
 */
export function empreinteIp(corps: Record<string, unknown>, cle: string) {
  const ip = typeof corps.ip === "string" && corps.ip.trim() !== "" ? corps.ip.trim().slice(0, 100) : "inconnue";
  return createHmac("sha256", cle).update(ip).digest("hex");
}
