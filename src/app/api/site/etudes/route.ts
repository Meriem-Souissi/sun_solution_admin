/* ------------------------------------------------------------------
   POST /api/site/etudes : reçoit les demandes du formulaire « Demander une étude »
   (/etude) du SITE PUBLIC (et de lui seul). Même principe que /api/site/devis-panier.

   Étapes :
   1. vérifier la clé secrète partagée avec le site public (CLE_API_SITE_PUBLIC)
   2. lire le corps de la requête (JSON, taille limitée)
   3. écarter les robots (pot de miel, formulaire rempli trop vite)
   4. vérifier les réponses et rédiger les lignes de la fiche (src/lib/validationDemandeEtude.ts)
   5. limites anti-spam + enregistrement (référence ET-…, 1re étape de l'historique)
   6. répondre au site public avec la référence, PUIS notifier l'équipe (after)

   Les fichiers joints (titre foncier, factures…) ne passent pas encore par ici : étape S3.
------------------------------------------------------------------ */
import { after } from "next/server";
import { empreinteIp, lireCorps, raisonRobot, repondre, verifierCle } from "@/lib/apiSite";
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { prochaineReference } from "@/lib/references";
import { TYPE_CLIENT_LABELS, TYPE_PROJET_LABELS } from "@/lib/statuts";
import { type DonneesDemandeEtude, verifierDemandeEtude } from "@/lib/validationDemandeEtude";

const ROUTE = "POST /api/site/etudes";
const TAILLE_MAX = 30_000; // caractères du corps (une quarantaine de réponses courtes)
const LIMITE_PAR_IP = 5; // demandes par heure depuis la même adresse IP
const LIMITE_GLOBALE = 30; // demandes par heure au total
const UNE_HEURE_MS = 60 * 60 * 1000;
const VERROU_ETUDES = 7005; // numéro du verrou PostgreSQL « compter puis enregistrer »

export async function POST(requete: Request) {
  // 1. La clé secrète du site public
  const acces = verifierCle(requete, ROUTE);
  if ("reponse" in acces) return acces.reponse;

  // 2. Le corps de la requête
  const lecture = await lireCorps(requete, TAILLE_MAX);
  if ("reponse" in lecture) return lecture.reponse;
  const corps = lecture.corps;

  // 3. Robots : on répond « OK » SANS rien enregistrer (le robot ne sait pas qu'il a été repéré)
  const robot = raisonRobot(corps);
  if (robot) {
    console.warn(`Demande d'étude ignorée (robot probable) : ${robot}`);
    return repondre(200, { ok: true });
  }

  // 4. Les réponses du formulaire (seulement celles du projet choisi)
  const { donnees, erreurs } = verifierDemandeEtude(corps);
  if (Object.keys(erreurs).length > 0) {
    return repondre(422, { ok: false, erreur: "Certains champs sont à corriger.", erreurs });
  }

  // 5. Limites + enregistrement, dans UNE transaction avec verrou
  //    (deux envois simultanés ne peuvent pas dépasser la limite ni avoir le même numéro)
  const ipEmpreinte = empreinteIp(corps, acces.cle);
  let enregistree: { id: string; reference: string } | null;
  try {
    enregistree = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_ETUDES})`;

      // Seules les études venues du site ont une empreinte IP (pas celles de la démo)
      const depuis = new Date(Date.now() - UNE_HEURE_MS);
      const deCetteIp = await tx.etude.count({ where: { ipEmpreinte, dateCreation: { gte: depuis } } });
      const auTotal = await tx.etude.count({ where: { ipEmpreinte: { not: null }, dateCreation: { gte: depuis } } });
      if (deCetteIp >= LIMITE_PAR_IP || auTotal >= LIMITE_GLOBALE) return null; // limite atteinte

      // Numéro suivant (ET-2026-017), puis l'étude et la 1re étape de l'historique
      const reference = await prochaineReference(tx, "ET");
      return tx.etude.create({
        data: {
          reference,
          ...donnees,
          ipEmpreinte,
          historique: { create: { statut: "nouveau", auteur: null } }, // auteur null = reçue depuis le site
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

  // 6. Le visiteur reçoit sa référence tout de suite ; la notification part APRÈS.
  //    Si elle échoue, l'étude est quand même enregistrée et visible dans l'admin.
  const { id, reference } = enregistree;
  after(() => notifierEquipe(id, reference, donnees));

  return repondre(201, { ok: true, reference });
}

/**
 * E-mail « Nouvelle demande d'étude » aux destinataires des Paramètres,
 * si la notification « Études » est activée.
 * « Répondre » dans cet e-mail écrit directement au client.
 */
async function notifierEquipe(id: string, reference: string, d: DonneesDemandeEtude) {
  try {
    const parametres =
      (await prisma.parametres.findUnique({
        where: { id: "principal" },
        select: { notifEtudes: true, destinataires: true },
      })) ?? PARAMETRES_DEFAUT;
    if (!parametres.notifEtudes || parametres.destinataires.length === 0) return;

    // Lien direct vers l'étude dans l'admin (si URL_ADMIN est réglée dans .env)
    const urlAdmin = process.env.URL_ADMIN?.trim().replace(/\/+$/, "");
    const lien = urlAdmin ? `\n\nVoir dans l'admin : ${urlAdmin}/etudes/${id}` : "";

    const lignes = (liste: { label: string; valeur: string }[]) =>
      liste.map((l) => `- ${l.label} : ${l.valeur}`).join("\n");
    const client = d.matricule
      ? `${TYPE_CLIENT_LABELS[d.typeClient]} (matricule fiscale : ${d.matricule})`
      : TYPE_CLIENT_LABELS[d.typeClient];
    const texte =
      `${d.nom} a demandé une étude depuis le site, le ${formatDateTime(new Date().toISOString())} (${reference}).\n\n` +
      `Projet : ${TYPE_PROJET_LABELS[d.typeProjet]}\nClient : ${client}\n` +
      `Téléphone : ${d.telephone}\nE-mail : ${d.email}\nAdresse : ${d.adresse}\n\n` +
      `Détails du projet :\n${lignes(d.etape2)}\n\n` +
      `Dimensions de l'installation :\n${lignes(d.etape3)}${lien}`;

    // Un e-mail par destinataire (10 au maximum, réglés dans les Paramètres)
    for (const destinataire of parametres.destinataires) {
      const envoi = await envoyerEmail({
        a: destinataire,
        sujet: `Nouvelle demande d'étude ${reference} (${TYPE_PROJET_LABELS[d.typeProjet]}) — ${d.nom}`,
        texte,
        repondreA: d.email,
      });
      if (!envoi.ok) console.error(`Notification non envoyée à ${destinataire} : ${envoi.erreur}`);
    }
  } catch (erreur) {
    console.error("Notification de la nouvelle demande d'étude :", erreur);
  }
}
