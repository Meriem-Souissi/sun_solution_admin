/* ------------------------------------------------------------------
   POST /api/site/messages : reçoit les messages du formulaire « Contactez-nous »
   du SITE PUBLIC (et de lui seul).

   Pourquoi une Route Handler (et pas une Server Action) ?
   L'appel vient d'un AUTRE site (le site public), pas d'une page de l'admin.

   Étapes :
   1. vérifier la clé secrète partagée avec le site public (CLE_API_SITE_PUBLIC)
   2. lire le corps de la requête (JSON, taille limitée)
   3. écarter les robots (pot de miel, formulaire rempli trop vite)
   4. vérifier les champs (src/lib/validationMessage.ts)
   5. limites anti-spam + enregistrement dans la base
   6. répondre au site public, PUIS envoyer la notification à l'équipe (after)

   Cette adresse n'a pas de cookie de session : le proxy laisse passer /api/,
   c'est la clé secrète qui la protège.
------------------------------------------------------------------ */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { type DonneesMessage, verifierMessage } from "@/lib/validationMessage";

const TAILLE_MAX = 20_000; // caractères du corps de la requête (un message fait au plus 3 000)
const DELAI_MIN_MS = 3_000; // un humain met plus de 3 s à remplir le formulaire
const LIMITE_PAR_IP = 5; // messages par heure depuis la même adresse IP
const LIMITE_GLOBALE = 30; // messages par heure au total (protège la boîte de l'équipe)
const UNE_HEURE_MS = 60 * 60 * 1000;
const VERROU_MESSAGES = 7002; // numéro du verrou PostgreSQL « compter puis enregistrer »

/** Raccourci : réponse JSON avec un code HTTP. */
function repondre(statut: number, corps: object) {
  return Response.json(corps, { status: statut });
}

/**
 * Compare la clé reçue à la clé attendue, en temps constant
 * (la durée de la comparaison ne révèle pas combien de caractères sont justes).
 * On compare les empreintes SHA-256 : elles ont toujours la même longueur.
 */
function cleValide(recue: string | null, attendue: string) {
  const a = createHash("sha256").update(recue ?? "").digest();
  const b = createHash("sha256").update(attendue).digest();
  return timingSafeEqual(a, b);
}

export async function POST(requete: Request) {
  // 1. La clé secrète du site public
  const cle = process.env.CLE_API_SITE_PUBLIC;
  if (!cle) {
    console.error("POST /api/site/messages : CLE_API_SITE_PUBLIC manque dans le fichier .env");
    return repondre(503, { ok: false, erreur: "Service non configuré." });
  }
  if (!cleValide(requete.headers.get("x-cle-api"), cle)) {
    return repondre(401, { ok: false, erreur: "Accès refusé." });
  }

  // 2. Lire le corps (JSON), en refusant les envois démesurés
  const brut = await requete.text();
  if (brut.length > TAILLE_MAX) {
    return repondre(413, { ok: false, erreur: "Message trop volumineux." });
  }
  let corps: Record<string, unknown>;
  try {
    corps = JSON.parse(brut);
  } catch {
    return repondre(400, { ok: false, erreur: "Requête invalide." });
  }
  if (typeof corps !== "object" || corps === null) {
    return repondre(400, { ok: false, erreur: "Requête invalide." });
  }

  // 3. Robots : champ caché « site web » rempli, ou formulaire envoyé en moins de 3 s.
  //    On répond « OK » SANS rien enregistrer : le robot ne sait pas qu'il a été repéré.
  const potDeMiel = typeof corps.siteWeb === "string" && corps.siteWeb.trim() !== "";
  const duree = Number(corps.dureeMs);
  if (potDeMiel || !Number.isFinite(duree) || duree < DELAI_MIN_MS) {
    console.warn(`Message ignoré (robot probable) : ${potDeMiel ? "champ caché rempli" : `envoyé en ${duree} ms`}`);
    return repondre(200, { ok: true });
  }

  // 4. Les champs du formulaire
  const { donnees, erreurs } = verifierMessage(corps);
  if (Object.keys(erreurs).length > 0) {
    return repondre(422, { ok: false, erreur: "Certains champs sont à corriger.", erreurs });
  }

  // 5a. Empreinte de l'adresse IP du visiteur (transmise par le site public).
  //     HMAC avec la clé secrète : impossible de retrouver l'IP à partir de l'empreinte.
  const ip = typeof corps.ip === "string" && corps.ip.trim() !== "" ? corps.ip.trim().slice(0, 100) : "inconnue";
  const ipEmpreinte = createHmac("sha256", cle).update(ip).digest("hex");

  // 5b. Limites + enregistrement, dans une transaction avec verrou :
  //     deux envois simultanés ne peuvent pas compter « 4 » en même temps et passer tous les deux.
  let id: string | null;
  try {
    id = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_MESSAGES})`;

      // Seuls les messages venus du site ont une empreinte IP (pas ceux du seed)
      const depuis = new Date(Date.now() - UNE_HEURE_MS);
      const deCetteIp = await tx.message.count({ where: { ipEmpreinte, dateCreation: { gte: depuis } } });
      const auTotal = await tx.message.count({ where: { ipEmpreinte: { not: null }, dateCreation: { gte: depuis } } });
      if (deCetteIp >= LIMITE_PAR_IP || auTotal >= LIMITE_GLOBALE) return null; // limite atteinte

      const message = await tx.message.create({ data: { ...donnees, ipEmpreinte }, select: { id: true } });
      return message.id;
    });
  } catch (erreur) {
    console.error("POST /api/site/messages :", erreur);
    return repondre(500, { ok: false, erreur: "Enregistrement impossible." });
  }
  if (!id) {
    return repondre(429, { ok: false, erreur: "Trop de messages envoyés. Réessayez plus tard." });
  }

  // 6. Le visiteur reçoit la réponse tout de suite ; la notification part APRÈS.
  //    Si elle échoue, le message est quand même enregistré et visible dans l'admin.
  const idMessage = id;
  after(() => notifierEquipe(idMessage, donnees));

  return repondre(201, { ok: true });
}

/**
 * E-mail « Nouveau message de contact » aux destinataires des Paramètres,
 * si la notification « Messages » est activée.
 * « Répondre » dans cet e-mail écrit directement au client.
 */
async function notifierEquipe(id: string, d: DonneesMessage) {
  try {
    const parametres =
      (await prisma.parametres.findUnique({
        where: { id: "principal" },
        select: { notifMessages: true, destinataires: true },
      })) ?? PARAMETRES_DEFAUT;
    if (!parametres.notifMessages || parametres.destinataires.length === 0) return;

    // Lien direct vers le message dans l'admin (si URL_ADMIN est réglée dans .env)
    const urlAdmin = process.env.URL_ADMIN?.trim().replace(/\/+$/, "");
    const lien = urlAdmin ? `\n\nVoir dans l'admin : ${urlAdmin}/messages/${id}` : "";

    const citation = d.message
      .split("\n")
      .map((ligne) => `> ${ligne}`)
      .join("\n");
    const texte =
      `${d.nom} vous a écrit depuis le site, le ${formatDateTime(new Date().toISOString())} :\n\n` +
      `Téléphone : ${d.telephone}\nE-mail : ${d.email}\nAdresse : ${d.adresse}\n\n` +
      `Message :\n${citation}${lien}`;

    // Un e-mail par destinataire (10 au maximum, réglés dans les Paramètres)
    for (const destinataire of parametres.destinataires) {
      const envoi = await envoyerEmail({
        a: destinataire,
        sujet: `Nouveau message de contact — ${d.nom}`,
        texte,
        repondreA: d.email,
      });
      if (!envoi.ok) console.error(`Notification non envoyée à ${destinataire} : ${envoi.erreur}`);
    }
  } catch (erreur) {
    console.error("Notification du nouveau message :", erreur);
  }
}
