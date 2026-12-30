/* ------------------------------------------------------------------
   POST /api/site/etudes : reçoit les demandes du formulaire « Demander une étude »
   (/etude) du SITE PUBLIC (et de lui seul). Même principe que /api/site/devis-panier.

   Le site envoie un formulaire « multipart/form-data » :
   - le champ « reponses » : les réponses en JSON (+ siteWeb, dureeMs, ip),
   - les fichiers, chacun dans le champ de son formulaire (aTitreFile, mtFacturesFiles…).

   Étapes :
   1. vérifier la clé secrète partagée avec le site public (CLE_API_SITE_PUBLIC)
   2. lire l'envoi (taille limitée)
   3. écarter les robots (pot de miel, formulaire rempli trop vite)
   4. vérifier les réponses (src/lib/validationDemandeEtude.ts)
      ET les fichiers attendus pour ce projet (src/lib/documentsEtude.ts)
   5. limites anti-spam, PUIS envoi des fichiers sur Cloudinary (en privé)
   6. enregistrement (référence ET-…, documents, 1re étape de l'historique) ;
      si l'enregistrement échoue, les fichiers envoyés sont supprimés (pas de fichier orphelin)
   7. répondre au site public avec la référence, PUIS notifier l'équipe (after)
------------------------------------------------------------------ */
import { after } from "next/server";
import { empreinteIp, lireFormulaire, raisonRobot, repondre, verifierCle } from "@/lib/apiSite";
import {
  type DocumentRecu,
  envoyerDocuments,
  supprimerDocuments,
  TAILLE_TOTALE_MAX,
  verifierDocuments,
} from "@/lib/documentsEtude";
import { envoyerEmail } from "@/lib/email";
import { formatDateTime } from "@/lib/format";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { prisma } from "@/lib/prisma";
import { prochaineReference } from "@/lib/references";
import { TYPE_CLIENT_LABELS, TYPE_PROJET_LABELS } from "@/lib/statuts";
import { type DonneesDemandeEtude, verifierDemandeEtude } from "@/lib/validationDemandeEtude";

const ROUTE = "POST /api/site/etudes";
const TAILLE_MAX = TAILLE_TOTALE_MAX + 1024 * 1024; // octets : les fichiers (40 Mo) + 1 Mo pour les réponses
const REPONSES_MAX = 30_000; // caractères du JSON des réponses (une quarantaine de réponses courtes)
const LIMITE_PAR_IP = 5; // demandes par heure depuis la même adresse IP
const LIMITE_GLOBALE = 30; // demandes par heure au total
const UNE_HEURE_MS = 60 * 60 * 1000;
const VERROU_ETUDES = 7005; // numéro du verrou PostgreSQL « compter puis enregistrer »

export async function POST(requete: Request) {
  // 1. La clé secrète du site public
  const acces = verifierCle(requete, ROUTE);
  if ("reponse" in acces) return acces.reponse;

  // 2. L'envoi : le formulaire, puis les réponses (JSON) qu'il contient
  const lecture = await lireFormulaire(requete, TAILLE_MAX);
  if ("reponse" in lecture) return lecture.reponse;
  const formulaire = lecture.formulaire;
  const corps = lireReponses(formulaire.get("reponses"));
  if (!corps) return repondre(400, { ok: false, erreur: "Requête invalide." });

  // 3. Robots : on répond « OK » SANS rien enregistrer (le robot ne sait pas qu'il a été repéré)
  const robot = raisonRobot(corps);
  if (robot) {
    console.warn(`Demande d'étude ignorée (robot probable) : ${robot}`);
    return repondre(200, { ok: true });
  }

  // 4. Les réponses (seulement celles du projet choisi), puis les fichiers attendus pour ce projet.
  //    Toutes les erreurs sont renvoyées ensemble (noms de champs du site).
  const { donnees, erreurs, fichiersAttendus } = verifierDemandeEtude(corps);
  const { documents, erreurs: erreursFichiers } = await verifierDocuments(formulaire, fichiersAttendus);
  const toutesErreurs = { ...erreurs, ...erreursFichiers };
  if (Object.keys(toutesErreurs).length > 0) {
    return repondre(422, { ok: false, erreur: "Certains champs sont à corriger.", erreurs: toutesErreurs });
  }

  // 5. Limites anti-spam AVANT l'envoi des fichiers (inutile d'envoyer des fichiers pour rien).
  //    Elles sont revérifiées à l'étape 6, dans la transaction (c'est cette vérification-là qui fait foi).
  const ipEmpreinte = empreinteIp(corps, acces.cle);
  const tropDeDemandes = () => repondre(429, { ok: false, erreur: "Trop de demandes envoyées. Réessayez plus tard." });
  if (await limiteAtteinte(prisma, ipEmpreinte)) return tropDeDemandes();

  //    Envoi des fichiers sur Cloudinary, en privé (tout ou rien)
  const publicIds = documents.length > 0 ? await envoyerDocuments(documents) : [];
  if (!publicIds) {
    return repondre(503, { ok: false, erreur: "Envoi des documents impossible." });
  }

  // 6. Enregistrement, dans UNE transaction avec verrou
  //    (deux envois simultanés ne peuvent pas dépasser la limite ni avoir le même numéro)
  let enregistree: { id: string; reference: string } | null;
  try {
    enregistree = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${VERROU_ETUDES})`;
      if (await limiteAtteinte(tx, ipEmpreinte)) return null;

      // Numéro suivant (ET-2026-017), puis l'étude, ses documents et la 1re étape de l'historique
      const reference = await prochaineReference(tx, "ET");
      return tx.etude.create({
        data: {
          reference,
          ...donnees,
          ipEmpreinte,
          documents: {
            create: documents.map((d, i) => ({
              nom: d.nom,
              rubrique: d.rubrique,
              format: d.format,
              fichier: publicIds[i], // même ordre que les documents
            })),
          },
          historique: { create: { statut: "nouveau", auteur: null } }, // auteur null = reçue depuis le site
        },
        select: { id: true, reference: true },
      });
    });
  } catch (erreur) {
    console.error(`${ROUTE} :`, erreur);
    await supprimerDocuments(publicIds); // rien n'est enregistré : les fichiers ne servent à rien
    return repondre(500, { ok: false, erreur: "Enregistrement impossible." });
  }
  if (!enregistree) {
    await supprimerDocuments(publicIds);
    return tropDeDemandes();
  }

  // 7. Le visiteur reçoit sa référence tout de suite ; la notification part APRÈS.
  //    Si elle échoue, l'étude est quand même enregistrée et visible dans l'admin.
  const { id, reference } = enregistree;
  after(() => notifierEquipe(id, reference, donnees, documents));

  return repondre(201, { ok: true, reference });
}

/** Les réponses du formulaire : le champ « reponses » doit contenir un objet JSON. Sinon null. */
function lireReponses(valeur: FormDataEntryValue | null): Record<string, unknown> | null {
  if (typeof valeur !== "string" || valeur.length > REPONSES_MAX) return null;
  try {
    const reponses: unknown = JSON.parse(valeur);
    if (typeof reponses === "object" && reponses !== null && !Array.isArray(reponses)) {
      return reponses as Record<string, unknown>;
    }
  } catch {
    // JSON illisible
  }
  return null;
}

/**
 * Vrai si la limite d'envois est atteinte : 5 demandes par heure depuis la même adresse IP,
 * ou 30 par heure au total. Seules les études venues du site ont une empreinte IP (pas celles de la démo).
 * « client » : prisma, ou la transaction en cours.
 */
async function limiteAtteinte(client: Pick<typeof prisma, "etude">, ipEmpreinte: string) {
  const depuis = new Date(Date.now() - UNE_HEURE_MS);
  const deCetteIp = await client.etude.count({ where: { ipEmpreinte, dateCreation: { gte: depuis } } });
  const auTotal = await client.etude.count({ where: { ipEmpreinte: { not: null }, dateCreation: { gte: depuis } } });
  return deCetteIp >= LIMITE_PAR_IP || auTotal >= LIMITE_GLOBALE;
}

/**
 * E-mail « Nouvelle demande d'étude » aux destinataires des Paramètres,
 * si la notification « Études » est activée.
 * « Répondre » dans cet e-mail écrit directement au client.
 */
async function notifierEquipe(id: string, reference: string, d: DonneesDemandeEtude, documents: DocumentRecu[]) {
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
    // Documents : le nombre de fichiers par rubrique, ex. « Les 12 dernières factures (12 fichiers) »
    const parRubrique = new Map<string, number>();
    for (const doc of documents) parRubrique.set(doc.rubrique, (parRubrique.get(doc.rubrique) ?? 0) + 1);
    const docs =
      parRubrique.size === 0
        ? ""
        : `\n\nDocuments joints (à ouvrir dans l'admin) :\n` +
          [...parRubrique].map(([rubrique, n]) => `- ${rubrique} (${n} fichier${n > 1 ? "s" : ""})`).join("\n");
    const client = d.matricule
      ? `${TYPE_CLIENT_LABELS[d.typeClient]} (matricule fiscale : ${d.matricule})`
      : TYPE_CLIENT_LABELS[d.typeClient];
    const texte =
      `${d.nom} a demandé une étude depuis le site, le ${formatDateTime(new Date().toISOString())} (${reference}).\n\n` +
      `Projet : ${TYPE_PROJET_LABELS[d.typeProjet]}\nClient : ${client}\n` +
      `Téléphone : ${d.telephone}\nE-mail : ${d.email}\nAdresse : ${d.adresse}\n\n` +
      `Détails du projet :\n${lignes(d.etape2)}\n\n` +
      `Dimensions de l'installation :\n${lignes(d.etape3)}${docs}${lien}`;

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
