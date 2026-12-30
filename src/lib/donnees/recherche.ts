/* ------------------------------------------------------------------
   Recherche globale (barre du haut) dans la base (« Data Access Layer »).

   On lit seulement les champs utiles des 5 rubriques, puis on filtre en JavaScript
   avec la MÊME règle et les MÊMES champs que la recherche de chaque page
   (correspond + champsEtude, champsDevisPanier… de src/lib/recherche.ts) :
   la barre du haut et la page trouvent donc toujours la même chose.

   Pourquoi pas un filtre SQL ? PostgreSQL ne sait pas ignorer les accents sans extension,
   ni les espaces d'un numéro de téléphone. Avec quelques centaines de lignes par rubrique,
   lire ces quelques champs ne prend que quelques millisecondes.
------------------------------------------------------------------ */
import "server-only"; // ce fichier ne doit jamais partir dans le navigateur

import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  champsDevisPanier,
  champsEtude,
  champsMessage,
  champsProduit,
  champsProjet,
  correspond,
} from "@/lib/recherche";
import { verifierSession } from "@/lib/session";
import type { GroupeRecherche, ResultatRecherche } from "@/types";

const MAX_PAR_GROUPE = 5; // au-delà, on indique seulement le nombre

/** Garde les lignes qui correspondent, et renvoie le total + les 5 premières (déjà dans l'ordre de la page). */
function groupe<T>(
  titre: string,
  icon: GroupeRecherche["icon"],
  lignes: T[],
  champs: (ligne: T) => string[],
  versResultat: (ligne: T) => ResultatRecherche,
  texte: string,
): GroupeRecherche {
  const trouvees = lignes.filter((l) => correspond(champs(l), texte));
  return { titre, icon, total: trouvees.length, resultats: trouvees.slice(0, MAX_PAR_GROUPE).map(versResultat) };
}

/** Les rubriques qui ont au moins un résultat, dans l'ordre : Études, Devis panier, Messages, Équipements, Projets. */
export async function rechercherDansLaBase(texte: string): Promise<GroupeRecherche[]> {
  await verifierSession();
  await connection();

  // Les 5 lectures en même temps, chacune dans l'ordre de sa page
  const [etudes, demandes, messages, produits, projets] = await Promise.all([
    prisma.etude.findMany({
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      select: { id: true, reference: true, nom: true, telephone: true, email: true },
    }),
    prisma.demandePanier.findMany({
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      select: { id: true, reference: true, nom: true, telephone: true, email: true, statut: true, bonLivraison: true },
    }),
    prisma.message.findMany({
      orderBy: [{ dateCreation: "desc" }, { id: "asc" }],
      select: { id: true, nom: true, telephone: true, email: true },
    }),
    prisma.produit.findMany({
      orderBy: { ordre: "asc" },
      select: { id: true, nom: true, categorie: { select: { nom: true } }, marque: { select: { nom: true } } },
    }),
    prisma.projet.findMany({
      orderBy: [{ dateCreation: "desc" }, { id: "desc" }],
      select: { id: true, titre: true, gouvernorat: true, categorie: { select: { nom: true } } },
    }),
  ]);

  const groupes = [
    groupe("Études", "clipboard", etudes, champsEtude, (e) => ({
      id: e.id,
      href: `/etudes/${e.id}`,
      titre: e.nom,
      detail: `${e.reference} · ${e.telephone}`,
    }), texte),
    groupe("Devis panier", "cart", demandes, champsDevisPanier, (d) => ({
      id: d.id,
      href: `/devis-panier/${d.id}`,
      titre: d.nom,
      detail: `${d.reference} · ${d.telephone}`,
    }), texte),
    groupe("Messages", "mail", messages, champsMessage, (m) => ({
      id: m.id,
      href: `/messages/${m.id}`,
      titre: m.nom,
      detail: m.email,
    }), texte),
    // { categorie: { nom: "Onduleurs" } } → "Onduleurs" (format attendu par champsProduit)
    groupe("Équipements", "panel", produits.map((p) => ({ id: p.id, nom: p.nom, categorie: p.categorie.nom, marque: p.marque.nom })), champsProduit, (p) => ({
      id: p.id,
      href: `/equipements/${p.id}`,
      titre: p.nom,
      detail: `${p.categorie} · ${p.marque}`,
    }), texte),
    groupe("Projets", "briefcase", projets.map((p) => ({ id: p.id, titre: p.titre, gouvernorat: p.gouvernorat, categorie: p.categorie.nom })), champsProjet, (p) => ({
      id: p.id,
      href: `/projets/${p.id}`,
      titre: p.titre,
      detail: `${p.categorie} · ${p.gouvernorat}`,
    }), texte),
  ];
  // Seulement les rubriques qui ont des résultats
  return groupes.filter((g) => g.total > 0);
}
