/* ------------------------------------------------------------------
   Enregistrement d'un devis (taux de TVA + lignes) : partie COMMUNE
   aux devis des études (src/actions/etudes.ts) et des demandes panier
   (src/actions/devisPanier.ts).

   Les actions vérifient la session et les données (verifierDevis), ouvrent
   la transaction, puis appellent ecrireDevis() à l'intérieur.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import type { Prisma } from "@/generated/prisma/client";
import type { LigneDevisEnvoyee } from "@/lib/validationDevis";

export const DEVIS_MODIFIE_ENTRE_TEMPS =
  "Ce devis a été enregistré entre-temps (par un autre admin ou dans un autre onglet). Actualisez la page pour voir sa dernière version.";

/** À quoi le devis appartient : une étude OU une demande panier (jamais les deux). */
export type LienDevis = { etudeId: string } | { demandePanierId: string };

/**
 * « Version vue » envoyée par le navigateur = date du dernier enregistrement affichée à l'écran.
 * Renvoie la date, null (devis jamais enregistré), ou undefined si la valeur est invalide.
 */
export function lireVersionVue(versionVue: unknown): Date | null | undefined {
  if (versionVue === null) return null;
  if (typeof versionVue !== "string") return undefined;
  const date = new Date(versionVue);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Écrit le devis dans la transaction reçue : crée le devis ou le met à jour,
 * puis remplace TOUTES ses lignes, dans l'ordre affiché.
 *
 * - dateVue = null : premier enregistrement. Si un devis existe déjà (créé entre-temps),
 *   la règle « un seul devis » (@unique) fait échouer create → erreur Prisma P2002.
 * - sinon : mise à jour SEULEMENT si le devis est toujours dans la version vue.
 *   Renvoie false si quelqu'un l'a enregistré entre-temps (rien n'est modifié).
 *
 * Les lignes doivent déjà avoir été vérifiées (verifierDevis).
 */
export async function ecrireDevis(
  tx: Prisma.TransactionClient,
  lien: LienDevis,
  dateVue: Date | null,
  lignes: LigneDevisEnvoyee[],
  tauxTva: number,
  auteur: string,
): Promise<boolean> {
  // Valeurs exactes pour les colonnes décimales : texte « 420.125 » (prix) et « 19.00 » (TVA).
  // La position garde l'ordre des lignes tel qu'il est affiché.
  const nouvellesLignes = lignes.map((l, position) => ({
    position,
    designation: l.designation.trim(),
    quantite: l.quantite,
    prixUnitaire: l.prixUnitaire.toFixed(3),
  }));
  const taux = tauxTva.toFixed(2);

  let devisId: string;
  if (dateVue === null) {
    const devis = await tx.devis.create({
      data: { ...lien, tauxTva: taux, enregistrePar: auteur },
      select: { id: true },
    });
    devisId = devis.id;
  } else {
    // updateMany + condition sur la date : 0 ligne modifiée si quelqu'un a enregistré entre-temps
    const maj = await tx.devis.updateMany({
      where: { ...lien, dateModification: dateVue },
      data: { tauxTva: taux, enregistrePar: auteur, dateModification: new Date() },
    });
    if (maj.count === 0) return false;

    const devis = await tx.devis.findUniqueOrThrow({ where: lien, select: { id: true } });
    devisId = devis.id;

    // On remplace toutes les anciennes lignes (plus simple et plus sûr que de comparer ligne par ligne)
    await tx.ligneDevis.deleteMany({ where: { devisId } });
  }

  await tx.ligneDevis.createMany({ data: nouvellesLignes.map((l) => ({ ...l, devisId })) });
  return true;
}
