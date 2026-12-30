/* ------------------------------------------------------------------
   POST /api/site/devis-panier : reçoit les demandes de devis du PANIER
   du SITE PUBLIC (et de lui seul). Même principe que /api/site/messages.

   Étapes :
   1. vérifier la clé secrète partagée avec le site public (CLE_API_SITE_PUBLIC)
   2. lire le corps de la requête (JSON, taille limitée)
   3. écarter les robots (pot de miel, formulaire rempli trop vite)
   4. vérifier les champs et la forme des articles (src/lib/validationDemandePanier.ts)
   5. vérifier que chaque article est un produit EN LIGNE du catalogue (base)
   6. limites anti-spam + enregistrement (référence DP-…, lignes, 1re étape de l'historique)
   7. répondre au site public avec la référence, PUIS notifier l'équipe (after)
------------------------------------------------------------------ */
import { after } from "next/server";
import { empreinteIp, lireCorps, raisonRobot, repondre, verifierCle } from "@/lib/apiSite";
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { prochaineReference } from "@/lib/references";
import { RECEPTIONS } from "@/lib/statuts";
import { type DonneesDemandePanier, verifierDemandePanier } from "@/lib/validationDemandePanier";

const ROUTE = "POST /api/site/devis-panier";
const TAILLE_MAX = 30_000; // caractères du corps (coordonnées + précisions + 50 articles)
const LIMITE_PAR_IP = 5; // demandes par heure depuis la même adresse IP
const LIMITE_GLOBALE = 30; // demandes par heure au total
const UNE_HEURE_MS = 60 * 60 * 1000;
const VERROU_DEMANDES_PANIER = 7004; // numéro du verrou PostgreSQL « compter puis enregistrer »

export async function POST(requete: Request) {
  // 1. La clé secrète du site public
  const acces = verifierCle(requete, ROUTE);
  if ("reponse" in acces) return acces.reponse;

  // 2. Le corps de la requête
  const lecture = await lireCorps(requete, TAILLE_MAX);
  if ("reponse" in lecture) return lecture.reponse;
  const corps = lecture.corps;

  // 3. Robots : on répond « OK » SANS rien enregistrer (le robot ne sait pas qu'il a été repéré).
  //    Pas de référence dans la réponse : le site affiche alors le message de succès sans numéro.
  const robot = raisonRobot(corps);
  if (robot) {
    console.warn(`Demande panier ignorée (robot probable) : ${robot}`);
    return repondre(200, { ok: true });
  }

  // 4. Les champs et la forme des articles
  const { donnees, erreurs } = verifierDemandePanier(corps);
  if (Object.keys(erreurs).length > 0) {
    // Un problème dans le panier lui-même est affiché tel quel ; sinon, message général
    const erreur = erreurs.lignes ?? "Certains champs sont à corriger.";
    return repondre(422, { ok: false, erreur, erreurs });
  }

  // 5. Chaque article doit être un produit EN LIGNE du catalogue.
  //    On enregistre le nom EXACT du catalogue (majuscules comprises), pour retrouver le produit
  //    dans le devis et à la livraison.
  let catalogue: Map<string, string>;
  try {
    catalogue = await lireCatalogue();
  } catch (erreur) {
    console.error(`${ROUTE} : lecture du catalogue impossible.`, erreur);
    return repondre(500, { ok: false, erreur: "Enregistrement impossible." });
  }
  const indisponibles = donnees.lignes.filter((l) => !catalogue.has(cleNom(l.produit))).map((l) => l.produit);
  if (indisponibles.length > 0) {
    const liste = indisponibles.map((p) => `« ${p} »`).join(", ");
    return repondre(422, {
      ok: false,
      erreur:
        indisponibles.length === 1
          ? `Ce produit n'est plus disponible : ${liste}. Retirez-le du panier, puis envoyez à nouveau.`
          : `Ces produits ne sont plus disponibles : ${liste}. Retirez-les du panier, puis envoyez à nouveau.`,
      produitsIndisponibles: indisponibles, // pour que le site les signale dans le panier
    });
  }
  const lignes = donnees.lignes.map((l) => ({ produit: catalogue.get(cleNom(l.produit))!, quantite: l.quantite }));

  // 6. Limites + enregistrement, dans UNE transaction avec verrou :
  //    deux envois simultanés ne peuvent pas compter « 4 » en même temps et passer tous les deux.
  const ipEmpreinte = empreinteIp(corps, acces.cle);
  let enregistree: { id: string; reference: string } | null;
  try {
    enregistree = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_DEMANDES_PANIER})`;

      // Seules les demandes venues du site ont une empreinte IP (pas celles de la démo)
      const depuis = new Date(Date.now() - UNE_HEURE_MS);
      const deCetteIp = await tx.demandePanier.count({ where: { ipEmpreinte, dateCreation: { gte: depuis } } });
      const auTotal = await tx.demandePanier.count({
        where: { ipEmpreinte: { not: null }, dateCreation: { gte: depuis } },
      });
      if (deCetteIp >= LIMITE_PAR_IP || auTotal >= LIMITE_GLOBALE) return null; // limite atteinte

      // Numéro suivant (DP-2026-007), puis la demande avec ses lignes et la 1re étape de l'historique
      const reference = await prochaineReference(tx, "DP");
      return tx.demandePanier.create({
        data: {
          reference,
          nom: donnees.nom,
          telephone: donnees.telephone,
          email: donnees.email,
          reception: donnees.reception,
          adresse: donnees.adresse,
          message: donnees.message,
          ipEmpreinte,
          lignes: { create: lignes.map((l, position) => ({ position, ...l })) },
          historique: { create: { statut: "nouvelle", auteur: null } }, // auteur null = reçue depuis le site
        },
        select: { id: true, reference: true },
      });
    });
  } catch (erreur) {
    console.error(`${ROUTE} :`, erreur);
    return repondre(500, { ok: false, erreur: "Enregistrement impossible." });
  }
  if (!enregistree) {
    return repondre(429, { ok: false, erreur: "Trop de demandes envoyées. Réessayez plus tard." });
  }

  // 7. Le visiteur reçoit sa référence tout de suite ; la notification part APRÈS.
  //    Si elle échoue, la demande est quand même enregistrée et visible dans l'admin.
  const { id, reference } = enregistree;
  after(() => notifierEquipe(id, reference, { ...donnees, lignes }));

  return repondre(201, { ok: true, reference });
}

/** Clé de comparaison d'un nom : sans espaces autour, en minuscules. */
function cleNom(nom: string) {
  return nom.trim().toLowerCase();
}

/**
 * Les noms commandables, depuis la base : nom en minuscules → nom exact du catalogue.
 * Seulement les produits EN LIGNE. Un produit avec des modèles se commande par le nom
 * de ses modèles ; un produit sans modèle, par son propre nom (comme le panier du site).
 */
async function lireCatalogue() {
  const produits = await prisma.produit.findMany({
    where: { visibilite: "en_ligne" },
    select: { nom: true, modeles: { select: { nom: true } } },
  });
  const catalogue = new Map<string, string>();
  for (const p of produits) {
    const noms = p.modeles.length > 0 ? p.modeles.map((m) => m.nom) : [p.nom];
    for (const nom of noms) catalogue.set(cleNom(nom), nom);
  }
  return catalogue;
}

/**
 * E-mail « Nouvelle demande de devis (panier) » aux destinataires des Paramètres,
 * si la notification « Devis panier » est activée.
 * « Répondre » dans cet e-mail écrit directement au client.
 */
async function notifierEquipe(id: string, reference: string, d: DonneesDemandePanier) {
  try {
    const parametres =
      (await prisma.parametres.findUnique({
        where: { id: "principal" },
        select: { notifDevisPanier: true, destinataires: true },
      })) ?? PARAMETRES_DEFAUT;
    if (!parametres.notifDevisPanier || parametres.destinataires.length === 0) return;

    // Lien direct vers la demande dans l'admin (si URL_ADMIN est réglée dans .env)
    const urlAdmin = process.env.URL_ADMIN?.trim().replace(/\/+$/, "");
    const lien = urlAdmin ? `\n\nVoir dans l'admin : ${urlAdmin}/devis-panier/${id}` : "";

    const articles = d.lignes.map((l) => `- ${l.quantite} × ${l.produit}`).join("\n");
    const reception = d.reception === "livraison" ? `Livraison : ${d.adresse}` : RECEPTIONS.retrait;
    const precisions = d.message
      ? `\n\nPrécisions :\n${d.message
          .split("\n")
          .map((ligne) => `> ${ligne}`)
          .join("\n")}`
      : "";
    const texte =
      `${d.nom} a envoyé une demande de devis depuis le panier du site, ` +
      `le ${formatDateTime(new Date().toISOString())} (${reference}).\n\n` +
      `Téléphone : ${d.telephone}\nE-mail : ${d.email}\n${reception}\n\n` +
      `Produits demandés :\n${articles}${precisions}${lien}`;

    // Un e-mail par destinataire (10 au maximum, réglés dans les Paramètres)
    for (const destinataire of parametres.destinataires) {
      const envoi = await envoyerEmail({
        a: destinataire,
        sujet: `Nouvelle demande de devis (panier) ${reference} — ${d.nom}`,
        texte,
        repondreA: d.email,
      });
      if (!envoi.ok) console.error(`Notification non envoyée à ${destinataire} : ${envoi.erreur}`);
    }
  } catch (erreur) {
    console.error("Notification de la nouvelle demande panier :", erreur);
  }
}
