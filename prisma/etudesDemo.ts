/* ------------------------------------------------------------------
   Les 18 demandes d'étude de démo (src/mocks/etudes.ts), avec leur historique,
   leurs notes, leurs documents (noms seulement) et leurs devis.

   Utilisé par :
   - prisma/seed.ts                     (base neuve : tout est recréé)
   - scripts/charger-etudes-demo.ts     (base existante : ajoute SEULEMENT les études)
------------------------------------------------------------------ */
import type { Prisma } from "../src/generated/prisma/client";
import { PARAMETRES_DEFAUT } from "../src/lib/parametresDefaut";
import { etudes } from "../src/mocks/etudes";
import { MAINTENANT } from "../src/mocks/maintenant";

/**
 * Crée les études de démo dans la transaction reçue.
 * Les mocks sont datés autour du 29/11/2026 (MAINTENANT) : toutes les dates sont décalées
 * d'autant pour que « 29/11/2026 » devienne « maintenant ». Les écarts sont gardés
 * (« reçue il y a 3 jours », visite prévue dans 3 jours…).
 * Renvoie le nombre d'études créées.
 */
export async function creerEtudesDemo(tx: Prisma.TransactionClient) {
  const decalage = Date.now() - MAINTENANT.getTime();
  const decaler = (date: string) => new Date(new Date(date).getTime() + decalage);

  for (const e of etudes) {
    await tx.etude.create({
      data: {
        id: e.id, // on garde l'id des mocks (comme pour les messages)
        reference: e.reference,
        nom: e.nom,
        telephone: e.telephone,
        email: e.email,
        adresse: e.adresse,
        typeClient: e.typeClient,
        matricule: e.matricule ?? null,
        typeProjet: e.typeProjet,
        etape2: e.etape2,
        etape3: e.etape3,
        statut: e.statut,
        visiteTechnique: e.visiteTechnique ? decaler(e.visiteTechnique) : null,
        dateCreation: decaler(e.dateCreation),

        // Tout le reste est créé en même temps, déjà relié à l'étude
        historique: {
          create: e.historique.map((h) => ({
            statut: h.statut,
            date: decaler(h.date),
            auteur: h.auteur, // null pour « nouveau » (demande arrivée du site)
          })),
        },
        notes: {
          create: e.notes.map((n) => ({ texte: n.texte, auteur: n.auteur, date: decaler(n.date) })),
        },
        documents: {
          create: e.documents.map((nom) => ({ nom })), // fichier vide : document fictif
        },
        // Un devis seulement si l'étude a des lignes chiffrées
        devis:
          e.devis.length > 0
            ? {
                create: {
                  tauxTva: PARAMETRES_DEFAUT.tauxTva,
                  lignes: {
                    create: e.devis.map((l, position) => ({
                      position,
                      designation: l.designation,
                      quantite: l.quantite,
                      prixUnitaire: l.prixUnitaire,
                    })),
                  },
                },
              }
            : undefined,
      },
    });
  }

  // Compteurs : le plus grand numéro de chaque série (« ET-2026-016 » → série ET-2026, 16)
  const maximums = new Map<string, number>();
  for (const e of etudes) {
    const [, serie, numero] = /^(ET-\d{4})-(\d+)$/.exec(e.reference) ?? [];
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

  return etudes.length;
}
