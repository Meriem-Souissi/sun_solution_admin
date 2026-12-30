/* ------------------------------------------------------------------
   Lecture des demandes de devis panier dans la base (« Data Access Layer »).

   Mêmes règles que etudes.ts :
   - lecture seulement (les écritures viendront dans src/actions/devisPanier.ts) ;
   - format des types de src/types (types DevisPanier et DevisPanierDetail de src/types) ;
   - seulement les champs utiles à l'admin (l'empreinte IP reste sur le serveur).
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { SELECTION_MOUVEMENT, versMouvement } from "@/lib/donnees/stock";
import { prisma } from "@/lib/prisma";
import { verifierSession } from "@/lib/session";
import type { DevisPanier, DevisPanierDetail, ReferenceDevisPanier } from "@/types";

// Champs lus pour la LISTE (sans historique, devis ni ipEmpreinte)
const CHAMPS_LISTE = {
  id: true,
  reference: true,
  nom: true,
  telephone: true,
  email: true,
  reception: true,
  adresse: true,
  message: true,
  statut: true,
  bonLivraison: true,
  dateCreation: true,
  lignes: { orderBy: { position: "asc" }, select: { produit: true, quantite: true } },
} satisfies Prisma.DemandePanierSelect;

// Une ligne lue avec CHAMPS_LISTE (type calculé par Prisma)
type LigneListe = Prisma.DemandePanierGetPayload<{ select: typeof CHAMPS_LISTE }>;

/** Conversion « format base » → « format interface » (date en texte ISO, champs vides absents plutôt que null). */
function versDevisPanier(ligne: LigneListe): DevisPanier {
  return {
    ...ligne,
    adresse: ligne.adresse ?? undefined, // null (retrait en atelier) → absente
    message: ligne.message ?? undefined,
    bonLivraison: ligne.bonLivraison ?? undefined,
    dateCreation: ligne.dateCreation.toISOString(),
  };
}

/** Toutes les demandes panier, de la plus récente à la plus ancienne (page « Devis (panier) »). */
export async function listerDemandesPanier(): Promise<DevisPanier[]> {
  await verifierSession(); // seul l'admin connecté lit ces données (sinon → /connexion)
  await connection(); // lire la base à CHAQUE visite, jamais pendant le build

  const lignes = await prisma.demandePanier.findMany({
    orderBy: [{ dateCreation: "desc" }, { id: "asc" }], // l'id départage deux dates égales
    select: CHAMPS_LISTE,
  });
  return lignes.map(versDevisPanier);
}

/**
 * Une demande complète (lignes, historique, devis, sorties de stock), ou null (→ page 404).
 * cache() : la page la demande 2 fois (titre de l'onglet + contenu),
 * mais la base n'est interrogée qu'une seule fois pendant cette visite.
 */
export const trouverDemandePanier = cache(async (id: string): Promise<DevisPanierDetail | null> => {
  await verifierSession();
  await connection();

  const ligne = await prisma.demandePanier.findUnique({
    where: { id },
    select: {
      ...CHAMPS_LISTE,
      // Historique : du plus ancien au plus récent (la fiche l'affiche à l'envers)
      historique: { orderBy: [{ date: "asc" }, { id: "asc" }], select: { statut: true, date: true, auteur: true } },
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

  // Sorties de stock de cette commande : la référence « DP-… » est écrite sur chaque mouvement
  const sorties = await prisma.mouvementStock.findMany({
    where: { type: "sortie", reference: ligne.reference },
    orderBy: [{ date: "asc" }, { id: "asc" }],
    select: SELECTION_MOUVEMENT,
  });

  const { historique, devis, ...resume } = ligne;
  return {
    ...versDevisPanier(resume),
    historique: historique.map((h) => ({ statut: h.statut, date: h.date.toISOString(), auteur: h.auteur })),
    // Decimal (nombre exact de la base) → nombre JavaScript, pour l'affichage et les calculs du devis
    devis: (devis?.lignes ?? []).map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) })),
    devisEnregistre: devis
      ? {
          tauxTva: Number(devis.tauxTva),
          dateModification: devis.dateModification.toISOString(),
          enregistrePar: devis.enregistrePar,
        }
      : undefined,
    sorties: sorties.map(versMouvement),
  };
});

/**
 * Nombre de demandes « Nouvelle » (pastille « Devis (panier) » du menu).
 * cache() : un seul comptage par visite, même si plusieurs composants le demandent.
 */
export const compterDemandesNouvelles = cache(async () => {
  await verifierSession();
  await connection();
  return prisma.demandePanier.count({ where: { statut: "nouvelle" } });
});

/** Chiffres de la carte « Devis panier en attente » du tableau de bord. */
export async function lireResumeDevisPanier() {
  await verifierSession();
  await connection();
  // Les deux comptages en même temps
  const [enAttente, total] = await Promise.all([
    compterDemandesNouvelles(),
    prisma.demandePanier.count(),
  ]);
  return { enAttente, total };
}

/** Identifiant et référence de chaque demande : liens « DP-… » des sorties de la page Stock. */
export async function listerReferencesDevisPanier(): Promise<ReferenceDevisPanier[]> {
  await verifierSession();
  await connection();
  return prisma.demandePanier.findMany({ select: { id: true, reference: true } });
}
