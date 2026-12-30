/* ------------------------------------------------------------------
   Lecture des demandes d'étude dans la base (« Data Access Layer »).

   Mêmes règles que messages.ts :
   - lecture seulement (les écritures sont dans src/actions/etudes.ts) ;
   - format des types de src/types (types Etude et EtudeResume de src/types) ;
   - seulement les champs utiles à l'admin (l'empreinte IP reste sur le serveur).
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { Etude, EtudeResume, InfoLigne, TypeClient, TypeProjet } from "@/types";

// Champs lus pour la LISTE (ni étapes 2 et 3, ni devis, ni ipEmpreinte)
const CHAMPS_RESUME = {
  id: true,
  reference: true,
  nom: true,
  telephone: true,
  email: true,
  adresse: true,
  typeClient: true,
  matricule: true,
  typeProjet: true,
  statut: true,
  dateCreation: true,
} satisfies Prisma.EtudeSelect;

// Ordre d'affichage : la plus récente en premier (l'id départage deux dates égales)
const PLUS_RECENTE_EN_PREMIER: Prisma.EtudeOrderByWithRelationInput[] = [
  { dateCreation: "desc" },
  { id: "asc" },
];

// Une ligne lue avec CHAMPS_RESUME (type calculé par Prisma)
type LigneResume = Prisma.EtudeGetPayload<{ select: typeof CHAMPS_RESUME }>;

/** Conversion « format base » → « format interface » (date en texte ISO, matricule absent plutôt que null). */
function versResume(ligne: LigneResume): EtudeResume {
  return {
    ...ligne,
    matricule: ligne.matricule ?? undefined,
    dateCreation: ligne.dateCreation.toISOString(),
  };
}

/**
 * Étapes 2 et 3 : la colonne JSON contient une liste [{ label, valeur }].
 * On ne garde que les éléments qui ont bien cette forme (sécurité si la donnée était abîmée).
 */
function versInfos(json: Prisma.JsonValue): InfoLigne[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((element) => {
    const info = element as { label?: unknown; valeur?: unknown } | null;
    return info && typeof info.label === "string" && typeof info.valeur === "string"
      ? [{ label: info.label, valeur: info.valeur }]
      : [];
  });
}

/** Toutes les demandes d'étude, de la plus récente à la plus ancienne (page Études). */
export async function listerEtudes(): Promise<EtudeResume[]> {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lire la base à CHAQUE visite, jamais pendant le build

  const lignes = await prisma.etude.findMany({ orderBy: PLUS_RECENTE_EN_PREMIER, select: CHAMPS_RESUME });
  return lignes.map(versResume);
}

/**
 * Une demande complète (étapes, documents, historique, notes, devis), ou null (→ page 404).
 * cache() : la page la demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverEtude = cache(async (id: string): Promise<Etude | null> => {
  const admin = await verifierSession(); // l'admin connecté : pour savoir quelles notes il peut supprimer
  await connection();

  const ligne = await prisma.etude.findUnique({
    where: { id },
    select: {
      ...CHAMPS_RESUME,
      etape2: true,
      etape3: true,
      visiteTechnique: true,
      // Documents : par rubrique, puis dans l'ordre d'envoi (l'identifiant Cloudinary reste sur le serveur)
      documents: {
        orderBy: [{ rubrique: "asc" }, { id: "asc" }],
        select: { id: true, nom: true, rubrique: true, fichier: true },
      },
      // Historique : du plus ancien au plus récent (la fiche l'affiche à l'envers)
      historique: { orderBy: [{ date: "asc" }, { id: "asc" }], select: { statut: true, date: true, auteur: true } },
      // Notes : la plus récente en premier
      notes: { orderBy: [{ date: "desc" }, { id: "asc" }], select: { id: true, texte: true, auteur: true, auteurId: true, date: true } },
      devis: {
        select: {
          tauxTva: true,
          dateModification: true,
          enregistrePar: true,
          lignes: {
            orderBy: { position: "asc" },
            select: { id: true, designation: true, quantite: true, prixUnitaire: true },
          },
        },
      },
    },
  });
  if (!ligne) return null;

  const { etape2, etape3, visiteTechnique, documents, historique, notes, devis, ...resume } = ligne;
  return {
    ...versResume(resume),
    etape2: versInfos(etape2),
    etape3: versInfos(etape3),
    visiteTechnique: visiteTechnique?.toISOString(),
    documents: documents.map((d) => ({
      id: d.id,
      nom: d.nom,
      rubrique: d.rubrique ?? undefined,
      ouvrable: d.fichier !== null,
    })),
    historique: historique.map((h) => ({ statut: h.statut, date: h.date.toISOString(), auteur: h.auteur })),
    // L'identifiant du compte auteur reste sur le serveur : la page reçoit seulement « supprimable »
    notes: notes.map((n) => ({
      id: n.id,
      texte: n.texte,
      auteur: n.auteur,
      date: n.date.toISOString(),
      supprimable: n.auteurId !== null && n.auteurId === admin.id,
    })),
    // Decimal (nombre exact de la base) → nombre JavaScript, pour l'affichage et les calculs du devis
    devis: (devis?.lignes ?? []).map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) })),
    devisEnregistre: devis
      ? {
          tauxTva: Number(devis.tauxTva),
          dateModification: devis.dateModification.toISOString(),
          enregistrePar: devis.enregistrePar,
        }
      : undefined,
  };
});

/**
 * Nombre de demandes « Nouveau » (pastille « Études » du menu et carte du tableau de bord).
 * cache() : un seul comptage par visite, même si plusieurs composants le demandent.
 */
export const compterEtudesNouvelles = cache(async () => {
  await verifierSession();
  await connection();
  return prisma.etude.count({ where: { statut: "nouveau" } });
});

/**
 * Ce que le tableau de bord affiche sur les études. La base fait les calculs :
 * comptages, répartitions, 5 dernières demandes, et seulement les 6 derniers mois pour le graphique.
 */
export async function lireResumeEtudes() {
  await verifierSession();
  await connection();

  const maintenant = new Date();
  const debutDuMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1);
  const debutGraphique = new Date(maintenant.getFullYear(), maintenant.getMonth() - 5, 1); // 6 mois avec celui-ci

  // Lectures indépendantes : lancées en même temps
  const [aTraiter, ceMois, total, parType, parClient, dernieres, pourGraphique] = await Promise.all([
    compterEtudesNouvelles(), // même comptage que la pastille du menu
    prisma.etude.count({ where: { dateCreation: { gte: debutDuMois } } }),
    prisma.etude.count(),
    prisma.etude.groupBy({ by: ["typeProjet"], _count: { _all: true } }),
    prisma.etude.groupBy({ by: ["typeClient"], _count: { _all: true } }),
    prisma.etude.findMany({ orderBy: PLUS_RECENTE_EN_PREMIER, take: 5, select: CHAMPS_RESUME }),
    prisma.etude.findMany({
      where: { dateCreation: { gte: debutGraphique } },
      select: { dateCreation: true, typeProjet: true },
    }),
  ]);

  // groupBy renvoie seulement les types présents : les absents valent 0
  const nombreParType = (type: TypeProjet) => parType.find((g) => g.typeProjet === type)?._count._all ?? 0;
  const nombreParClient = (type: TypeClient) => parClient.find((g) => g.typeClient === type)?._count._all ?? 0;

  return {
    aTraiter,
    ceMois,
    total,
    parType: {
      autorisation: nombreParType("autorisation"),
      autoproduction: nombreParType("autoproduction"),
      pompage: nombreParType("pompage"),
    },
    particuliers: nombreParClient("physique"),
    entreprises: nombreParClient("morale"),
    dernieres: dernieres.map(versResume),
    pourGraphique: pourGraphique.map((e) => ({ typeProjet: e.typeProjet, dateCreation: e.dateCreation.toISOString() })),
  };
}
