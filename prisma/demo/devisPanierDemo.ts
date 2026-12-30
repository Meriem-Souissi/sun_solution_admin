/* ------------------------------------------------------------------
   Les 6 demandes de devis panier de démo (prisma/demo/devisPanier.ts),
   avec les lignes du panier, l'historique des statuts et, pour les devis
   déjà envoyés, le devis avec ses prix.

   Utilisé par :
   - prisma/seed.ts                          (base neuve : tout est recréé)
   - scripts/charger-devis-panier-demo.ts    (base existante : ajoute SEULEMENT ces demandes)

   Les dates de la démo (octobre-novembre 2026) sont gardées telles quelles :
   la livraison de DP-2026-002 doit correspondre à ses sorties de stock
   (même date, même bon de livraison), déjà présentes sur la page Stock.
------------------------------------------------------------------ */
import type { Prisma } from "../../src/generated/prisma/client";
import { PARAMETRES_DEFAUT } from "../../src/lib/parametresDefaut";
import { devisPanier, PRIX_DEMO } from "./devisPanier";
import { mouvementsStock } from "./mouvementsStock";
import type { DevisPanierStatut } from "../../src/types";

const AUTEUR_DEMO = "L'équipe Sun Solution"; // comme pour les études de démo
const JOUR = 24 * 60 * 60 * 1000;

// Étapes parcourues pour arriver à chaque statut (la 1re, « nouvelle », vient du site)
const PARCOURS: Record<DevisPanierStatut, DevisPanierStatut[]> = {
  nouvelle: ["nouvelle"],
  devis_envoye: ["nouvelle", "devis_envoye"],
  confirmee: ["nouvelle", "devis_envoye", "confirmee"],
  livree: ["nouvelle", "devis_envoye", "confirmee", "livree"],
  annulee: ["nouvelle", "annulee"],
};

// Jours écoulés entre la demande et chaque étape (la livraison, elle, suit le stock)
const DELAI_JOURS: Partial<Record<DevisPanierStatut, number>> = {
  devis_envoye: 1,
  confirmee: 3,
  annulee: 2,
};

/**
 * Crée les demandes panier de démo dans la transaction reçue.
 * Renvoie le nombre de demandes créées.
 */
export async function creerDevisPanierDemo(tx: Prisma.TransactionClient) {
  for (const d of devisPanier) {
    const creation = new Date(d.dateCreation);

    // Livraison : date et bon de livraison repris des sorties de stock de cette commande
    const sortie = mouvementsStock.find((m) => m.type === "sortie" && m.reference === d.reference);
    if (d.statut === "livree" && !sortie) {
      throw new Error(`${d.reference} est livrée, mais aucune sortie de stock ne la mentionne.`);
    }

    // Date de chaque étape de l'historique
    const dateEtape = (statut: DevisPanierStatut) => {
      if (statut === "nouvelle") return creation;
      if (statut === "livree") return new Date(sortie!.date);
      return new Date(creation.getTime() + (DELAI_JOURS[statut] ?? 0) * JOUR);
    };

    // Devis : seulement s'il a déjà été envoyé au client (prix de démo)
    const devisEnvoye = PARCOURS[d.statut].includes("devis_envoye");
    if (devisEnvoye) {
      const sansPrix = d.lignes.find((l) => !(PRIX_DEMO[l.produit] > 0));
      if (sansPrix) throw new Error(`${d.reference} : pas de prix de démo pour « ${sansPrix.produit} ».`);
    }

    await tx.demandePanier.create({
      data: {
        id: d.id, // on garde l'id de la démo : les liens /devis-panier/6 continuent de marcher
        reference: d.reference,
        nom: d.nom,
        telephone: d.telephone,
        email: d.email,
        reception: d.reception,
        adresse: d.adresse ?? null, // null = retrait en atelier
        message: d.message ?? null,
        statut: d.statut,
        bonLivraison: d.statut === "livree" ? (sortie!.bonLivraison ?? null) : null,
        dateCreation: creation,

        // Tout le reste est créé en même temps, déjà relié à la demande
        lignes: {
          create: d.lignes.map((l, position) => ({ position, produit: l.produit, quantite: l.quantite })),
        },
        historique: {
          create: PARCOURS[d.statut].map((statut) => ({
            statut,
            date: dateEtape(statut),
            auteur: statut === "nouvelle" ? null : AUTEUR_DEMO, // null = reçue depuis le site
          })),
        },
        devis: devisEnvoye
          ? {
              create: {
                tauxTva: PARAMETRES_DEFAUT.tauxTva,
                dateModification: dateEtape("devis_envoye"), // enregistré le jour de l'envoi
                lignes: {
                  create: d.lignes.map((l, position) => ({
                    position,
                    designation: l.produit,
                    quantite: l.quantite,
                    prixUnitaire: PRIX_DEMO[l.produit],
                  })),
                },
              },
            }
          : undefined,
      },
    });
  }

  // Compteurs : le plus grand numéro de chaque série (« DP-2026-006 » → série DP-2026, 6)
  const maximums = new Map<string, number>();
  for (const d of devisPanier) {
    const [, serie, numero] = /^(DP-\d{4})-(\d+)$/.exec(d.reference) ?? [];
    if (serie) maximums.set(serie, Math.max(maximums.get(serie) ?? 0, Number(numero)));
  }
  for (const [nom, valeur] of maximums) {
    // upsert : si la série existe déjà, on garde le plus grand des deux numéros
    const existant = await tx.compteurReference.findUnique({ where: { nom } });
    await tx.compteurReference.upsert({
      where: { nom },
      create: { nom, valeur },
      update: { valeur: Math.max(valeur, existant?.valeur ?? 0) },
    });
  }

  return devisPanier.length;
}
