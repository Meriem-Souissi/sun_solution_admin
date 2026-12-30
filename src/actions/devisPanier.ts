"use server"; // toutes les fonctions de ce fichier s'exécutent SUR LE SERVEUR

/* ------------------------------------------------------------------
   Server Actions des demandes de devis panier (fiche d'une demande).

   Mêmes étapes que les autres fichiers de src/actions/ :
   1. vérifier que l'admin est connecté (adminDeLAction)
   2. revérifier les données reçues (elles viennent du navigateur)
   3. écrire dans la base (les dates sont celles du SERVEUR)
   4. revalidatePath() → Next réaffiche les pages avec les données à jour
   5. renvoyer { ok: true } ou { ok: false, erreur: "..." } au composant

   Parcours : Nouvelle → Devis envoyé → Confirmée → Livrée (livrerCommande : sorties de stock).
   Annulée : possible tant que la commande n'est pas livrée.

   Protection contre deux admins en même temps : chaque action qui dépend du statut
   envoie le statut AFFICHÉ, et la base ne change rien s'il a changé entre-temps.
   L'enregistrement du devis et le passage d'étape « verrouillent » la demande
   (SELECT … FOR UPDATE) : ils ne peuvent pas se croiser.
------------------------------------------------------------------ */

import { revalidatePath } from "next/cache";
import type { ResultatAction } from "@/actions/equipements";
import { Prisma } from "@/generated/prisma/client";
import { DEVIS_MODIFIE_ENTRE_TEMPS, ecrireDevis, lireVersionVue } from "@/lib/devis";
import { prisma } from "@/lib/prisma";
import { adminDeLAction, SESSION_EXPIREE } from "@/lib/session";
import { DEVIS_PANIER_STATUTS } from "@/lib/statuts";
import { BON_LIVRAISON_MAX, preparerLivraison } from "@/lib/stock";
import { type LigneDevisEnvoyee, verifierDevis } from "@/lib/validationDevis";
import type { DevisPanierStatut } from "@/types";

const DEMANDE_INTROUVABLE = "Cette demande n'existe plus (elle a peut-être été supprimée). Actualisez la page.";
const MODIFIEE_ENTRE_TEMPS =
  "Le statut de cette demande a été modifié entre-temps (par un autre admin ou dans un autre onglet). Actualisez la page.";
const DEVIS_VERROUILLE = "Ce devis est verrouillé : la commande est confirmée, livrée ou annulée.";
const DONNEES_INVALIDES = { ok: false, erreur: "Données invalides." } as const;
const ERREUR_TECHNIQUE = { ok: false, erreur: "Enregistrement impossible. Réessayez dans un instant." } as const;

// Étape suivante (sans la livraison, branchée à l'étape P3) et étape précédente
const SUIVANTE: Partial<Record<DevisPanierStatut, DevisPanierStatut>> = {
  nouvelle: "devis_envoye",
  devis_envoye: "confirmee",
};
const PRECEDENTE: Partial<Record<DevisPanierStatut, DevisPanierStatut>> = {
  devis_envoye: "nouvelle",
  confirmee: "devis_envoye", // jamais depuis « livree » : le stock a été retiré
};
// Statuts où le devis peut encore être modifié
const DEVIS_MODIFIABLE: DevisPanierStatut[] = ["nouvelle", "devis_envoye"];

/** Vrai si la valeur est un identifiant non vide. */
function estId(id: unknown): id is string {
  return typeof id === "string" && id !== "" && id.length <= 100;
}

/** Vrai si la valeur est un des 5 statuts. */
function estStatut(statut: unknown): statut is DevisPanierStatut {
  return typeof statut === "string" && Object.keys(DEVIS_PANIER_STATUTS).includes(statut);
}

/**
 * Verrouille la demande jusqu'à la fin de la transaction et renvoie son statut (null si elle n'existe pas).
 * Une autre transaction qui veut la verrouiller ATTEND la fin de celle-ci : deux actions
 * sur la même demande (ex. « Confirmer » et « Enregistrer le devis ») passent l'une après l'autre.
 */
async function verrouillerDemande(tx: Prisma.TransactionClient, id: string) {
  const lignes = await tx.$queryRaw<{ statut: DevisPanierStatut }[]>`
    SELECT statut::text AS statut FROM demandes_panier WHERE id = ${id} FOR UPDATE`;
  return lignes[0]?.statut ?? null;
}

/**
 * Changement de statut + ligne d'historique, SEULEMENT si le statut est toujours celui affiché.
 * Renvoie le message d'erreur, ou null si c'est fait.
 */
async function changerStatut(
  tx: Prisma.TransactionClient,
  id: string,
  statutAffiche: DevisPanierStatut,
  nouveau: DevisPanierStatut,
  auteur: string,
): Promise<string | null> {
  const maj = await tx.demandePanier.updateMany({ where: { id, statut: statutAffiche }, data: { statut: nouveau } });
  if (maj.count === 0) {
    const existe = (await tx.demandePanier.count({ where: { id } })) > 0;
    return existe ? MODIFIEE_ENTRE_TEMPS : DEMANDE_INTROUVABLE;
  }
  await tx.historiquePanier.create({ data: { demandeId: id, statut: nouveau, auteur } });
  return null;
}

/* ==================================================================
   Devis
   ================================================================== */

/**
 * Enregistrer le devis d'une demande panier (même écriture que pour les études).
 * Refusé si la commande est confirmée, livrée ou annulée (devis verrouillé).
 */
export async function enregistrerDevisPanier(
  id: string,
  versionVue: string | null,
  lignes: LigneDevisEnvoyee[],
  tauxTva: number,
): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut modifier
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (!estId(id)) return DONNEES_INVALIDES;
  const dateVue = lireVersionVue(versionVue);
  if (dateVue === undefined) return DONNEES_INVALIDES;
  const probleme = verifierDevis(lignes, tauxTva);
  if (probleme) return { ok: false, erreur: probleme };

  // 3. Transaction : on verrouille la demande, on vérifie son statut, puis on écrit le devis
  let erreur: string | null;
  try {
    erreur = await prisma.$transaction(async (tx) => {
      const statut = await verrouillerDemande(tx, id);
      if (statut === null) return DEMANDE_INTROUVABLE;
      if (!DEVIS_MODIFIABLE.includes(statut)) return DEVIS_VERROUILLE;

      const ecrit = await ecrireDevis(tx, { demandePanierId: id }, dateVue, lignes, tauxTva, admin.nom);
      return ecrit ? null : DEVIS_MODIFIE_ENTRE_TEMPS;
    });
  } catch (e) {
    // P2002 : un devis a été créé entre-temps pour cette demande
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, erreur: DEVIS_MODIFIE_ENTRE_TEMPS };
    }
    console.error("enregistrerDevisPanier :", e);
    return ERREUR_TECHNIQUE;
  }
  if (erreur) return { ok: false, erreur };

  // 4. La fiche relit le devis (date d'enregistrement, auteur)
  revalidatePath(`/devis-panier/${id}`);
  return { ok: true };
}

/* ==================================================================
   Statut
   ================================================================== */

/**
 * Étape suivante : « Nouvelle » → « Devis envoyé », ou « Devis envoyé » → « Confirmée ».
 * versionDevisVue = date du devis affiché : on ne valide jamais un devis que l'admin n'a pas vu.
 * Le devis doit être enregistré et complet.
 */
export async function avancerStatutPanier(
  id: string,
  statutAffiche: DevisPanierStatut,
  versionDevisVue: string | null,
): Promise<ResultatAction> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  if (!estId(id) || !estStatut(statutAffiche)) return DONNEES_INVALIDES;
  const nouveau = SUIVANTE[statutAffiche];
  if (!nouveau) return DONNEES_INVALIDES; // pas d'étape suivante ici (livraison : livrerCommande)
  const dateVue = lireVersionVue(versionDevisVue);
  if (dateVue === undefined) return DONNEES_INVALIDES;
  if (dateVue === null) return { ok: false, erreur: "Enregistrez d'abord le devis." };

  let erreur: string | null;
  try {
    erreur = await prisma.$transaction(async (tx) => {
      // Verrou : le devis ne peut pas être modifié pendant cette vérification
      const statut = await verrouillerDemande(tx, id);
      if (statut === null) return DEMANDE_INTROUVABLE;
      if (statut !== statutAffiche) return MODIFIEE_ENTRE_TEMPS;

      // Le devis de la base : celui que l'admin voit, et complet
      const devis = await tx.devis.findUnique({
        where: { demandePanierId: id },
        select: { tauxTva: true, dateModification: true, lignes: { select: { designation: true, quantite: true, prixUnitaire: true } } },
      });
      if (!devis) return "Enregistrez d'abord le devis.";
      if (devis.dateModification.getTime() !== dateVue.getTime()) {
        return "Le devis a été modifié entre-temps. Actualisez la page pour voir sa dernière version.";
      }
      const probleme = verifierDevis(
        devis.lignes.map((l) => ({ ...l, prixUnitaire: Number(l.prixUnitaire) })),
        Number(devis.tauxTva),
      );
      if (probleme) return `Le devis est incomplet : ${probleme}`;

      return changerStatut(tx, id, statutAffiche, nouveau, admin.nom);
    });
  } catch (e) {
    console.error("avancerStatutPanier :", e);
    return ERREUR_TECHNIQUE;
  }
  if (erreur) return { ok: false, erreur };

  // Pastille du menu, liste, fiche et tableau de bord relus dans la base
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Revenir à l'étape précédente (erreur de clic) : « Confirmée » → « Devis envoyé » → « Nouvelle ». */
export async function revenirEtapePrecedente(id: string, statutAffiche: DevisPanierStatut): Promise<ResultatAction> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  if (!estId(id) || !estStatut(statutAffiche)) return DONNEES_INVALIDES;
  const precedent = PRECEDENTE[statutAffiche];
  if (!precedent) return { ok: false, erreur: "Impossible de revenir en arrière depuis ce statut." };

  return enregistrerChangement(id, statutAffiche, precedent, admin.nom, "revenirEtapePrecedente");
}

/** Annuler la demande (définitif), tant que la commande n'est pas livrée. */
export async function annulerDemandePanier(id: string, statutAffiche: DevisPanierStatut): Promise<ResultatAction> {
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  if (!estId(id) || !estStatut(statutAffiche)) return DONNEES_INVALIDES;
  if (statutAffiche === "livree" || statutAffiche === "annulee") {
    return { ok: false, erreur: "Une commande livrée ou déjà annulée ne peut pas être annulée." };
  }

  return enregistrerChangement(id, statutAffiche, "annulee", admin.nom, "annulerDemandePanier");
}

/** Partie commune : changement de statut + historique dans une transaction, puis mise à jour des pages. */
async function enregistrerChangement(
  id: string,
  statutAffiche: DevisPanierStatut,
  nouveau: DevisPanierStatut,
  auteur: string,
  nomAction: string,
): Promise<ResultatAction> {
  let erreur: string | null;
  try {
    erreur = await prisma.$transaction((tx) => changerStatut(tx, id, statutAffiche, nouveau, auteur));
  } catch (e) {
    console.error(`${nomAction} :`, e);
    return ERREUR_TECHNIQUE;
  }
  if (erreur) return { ok: false, erreur };

  revalidatePath("/", "layout");
  return { ok: true };
}

/* ==================================================================
   Suppression
   ================================================================== */

/**
 * Supprimer une demande (doublon, spam…), SEULEMENT si elle est « Nouvelle » ou « Annulée ».
 * Une commande confirmée ou livrée est gardée : la page Stock peut y faire référence (DP-…).
 * Ses lignes, son historique et son devis sont supprimés avec elle (onDelete: Cascade).
 */
export async function supprimerDemandePanier(id: string): Promise<ResultatAction> {
  if (!(await adminDeLAction())) return SESSION_EXPIREE;
  if (!estId(id)) return DONNEES_INVALIDES;

  try {
    // deleteMany avec la condition sur le statut : la base vérifie la règle au moment de supprimer
    const supp = await prisma.demandePanier.deleteMany({ where: { id, statut: { in: ["nouvelle", "annulee"] } } });
    if (supp.count === 0) {
      const existe = (await prisma.demandePanier.count({ where: { id } })) > 0;
      return {
        ok: false,
        erreur: existe ? "Seule une demande « Nouvelle » ou « Annulée » peut être supprimée. Actualisez la page." : DEMANDE_INTROUVABLE,
      };
    }
  } catch (e) {
    console.error("supprimerDemandePanier :", e);
    return { ok: false, erreur: "Suppression impossible. Réessayez dans un instant." };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/* ==================================================================
   Livraison
   ================================================================== */

/** Erreur lancée DANS la transaction pour tout annuler (stock déjà retiré compris). */
class LivraisonRefusee extends Error {}

/**
 * Livrer une commande confirmée : les produits du DEVIS sortent du stock.
 * Tout ou rien : si un seul modèle n'a pas assez de pièces, rien n'est retiré.
 * versionDevisVue = date du devis affiché dans la fenêtre (on ne livre jamais un devis qu'on n'a pas vu).
 */
export async function livrerCommande(id: string, versionDevisVue: string, bonLivraison: string): Promise<ResultatAction> {
  // 1. Seul l'admin connecté peut livrer
  const admin = await adminDeLAction();
  if (!admin) return SESSION_EXPIREE;

  // 2. Vérifier les données reçues
  if (!estId(id) || typeof bonLivraison !== "string") return DONNEES_INVALIDES;
  const dateVue = lireVersionVue(versionDevisVue);
  if (!dateVue) return DONNEES_INVALIDES; // null (pas de devis) ou valeur invalide
  const bon = bonLivraison.trim();
  if (!bon) return { ok: false, erreur: "Saisissez le n° du bon de livraison." };
  if (bon.length > BON_LIVRAISON_MAX) {
    return { ok: false, erreur: `Le n° du bon de livraison fait au plus ${BON_LIVRAISON_MAX} caractères.` };
  }

  // 3. Une seule transaction : stock, mouvements, statut et historique, ou rien du tout
  try {
    await prisma.$transaction(
      async (tx) => {
        // a. Verrou : personne ne peut changer cette demande (statut, devis) pendant la livraison
        const statut = await verrouillerDemande(tx, id);
        if (statut === null) throw new LivraisonRefusee(DEMANDE_INTROUVABLE);
        if (statut !== "confirmee") {
          throw new LivraisonRefusee("Seule une commande confirmée peut être livrée. Actualisez la page.");
        }
        const demande = await tx.demandePanier.findUniqueOrThrow({ where: { id }, select: { reference: true, nom: true } });

        // b. Le devis : celui affiché dans la fenêtre
        const devis = await tx.devis.findUnique({
          where: { demandePanierId: id },
          select: { dateModification: true, lignes: { orderBy: { position: "asc" }, select: { designation: true, quantite: true } } },
        });
        if (!devis || devis.dateModification.getTime() !== dateVue.getTime()) {
          throw new LivraisonRefusee("Le devis a été modifié entre-temps. Actualisez la page.");
        }

        // c. Lignes du devis → sorties de stock (même règle que la fenêtre, avec le stock de la base)
        const catalogue = await tx.produit.findMany({
          select: { id: true, nom: true, stock: true, modeles: { select: { id: true, nom: true, stock: true } } },
        });
        const { sorties, aPreciser } = preparerLivraison(catalogue, devis.lignes);
        if (aPreciser.length > 0) {
          throw new LivraisonRefusee(`Modèle à préciser pour « ${aPreciser[0].designation} » : ${aPreciser[0].raison}`);
        }
        if (sorties.length === 0) {
          throw new LivraisonRefusee("Aucune ligne du devis ne correspond à un produit du catalogue : rien à sortir du stock.");
        }

        // d. Retrait du stock. La condition « stock >= quantité » et la soustraction sont faites
        //    EN UNE FOIS par PostgreSQL : deux livraisons en même temps ne peuvent pas rendre le stock négatif.
        for (const s of sorties) {
          const assez = { stock: { gte: s.quantite } };
          const retrait = { stock: { decrement: s.quantite } };
          const maj = s.modeleId
            ? await tx.modele.updateMany({ where: { id: s.modeleId, ...assez }, data: retrait })
            : await tx.produit.updateMany({ where: { id: s.produitId, modeles: { none: {} }, ...assez }, data: retrait });
          if (maj.count === 0) {
            // Pas assez de pièces (ou article supprimé) : on lit le stock réel pour le message, puis on annule TOUT
            const reste = s.modeleId
              ? await tx.modele.findUnique({ where: { id: s.modeleId }, select: { stock: true } })
              : await tx.produit.findUnique({ where: { id: s.produitId }, select: { stock: true } });
            throw new LivraisonRefusee(
              reste
                ? `Stock insuffisant pour « ${s.libelle} » : il reste ${reste.stock} pièce${reste.stock > 1 ? "s" : ""} pour ${s.quantite} à livrer. Rien n'a été retiré du stock.`
                : `« ${s.libelle} » n'existe plus dans le catalogue. Actualisez la page.`,
            );
          }
        }

        // e. Une sortie par article dans l'historique du stock (lien « DP-… » sur la page Stock)
        await tx.mouvementStock.createMany({
          data: sorties.map((s) => ({
            type: "sortie" as const,
            quantite: -s.quantite, // négative : des pièces sortent
            libelle: s.libelle, // nom AU MOMENT de la livraison
            reference: demande.reference,
            motif: demande.nom, // le client
            bonLivraison: bon,
            produitId: s.produitId,
            modeleId: s.modeleId,
          })),
        });

        // f. La demande : « Livrée », son bon de livraison et la ligne d'historique
        await tx.demandePanier.update({ where: { id }, data: { statut: "livree", bonLivraison: bon } });
        await tx.historiquePanier.create({ data: { demandeId: id, statut: "livree", auteur: admin.nom } });
      },
      { timeout: 15000 }, // plusieurs modèles à mettre à jour : on laisse un peu plus que les 5 s par défaut
    );
  } catch (e) {
    if (e instanceof LivraisonRefusee) return { ok: false, erreur: e.message };
    console.error("livrerCommande :", e);
    return { ok: false, erreur: "Livraison impossible. Réessayez dans un instant." };
  }

  // 4. Fiche, liste, page Stock, Équipements, menu et tableau de bord relus dans la base
  revalidatePath("/", "layout");
  return { ok: true };
}
