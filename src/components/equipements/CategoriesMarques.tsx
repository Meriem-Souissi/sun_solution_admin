"use client"; // nécessaire : on passe des fonctions (nbUtilisations) à ListeEditable

import { ajouterElementListe, supprimerElementListe } from "@/actions/equipements";
import ListeEditable from "@/components/ui/ListeEditable";
import PageHeader from "@/components/ui/PageHeader";
import type { Produit } from "@/types";

/*
  Gestion des catégories, des marques et des unités de puissance du catalogue.
  Un élément encore utilisé par un produit ne peut pas être supprimé :
  il faut d'abord modifier ces produits.
  Ajouts et suppressions : enregistrés dans la base (Server Actions).
*/

export default function CategoriesMarques({
  categories,
  marques,
  unites,
  produits,
}: {
  categories: string[];
  marques: string[];
  unites: string[];
  produits: Produit[];
}) {
  return (
    <>
      <PageHeader
        eyebrow="Équipements"
        title="Catégories, marques & unités"
        description="Listes proposées dans le formulaire produit et dans les filtres de la page Équipements."
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Équipements", href: "/equipements" },
          { label: "Catégories, marques & unités" },
        ]}
      />

      {/* 1 colonne sur téléphone, 2 sur tablette, 3 sur grand écran */}
      <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ListeEditable
          titre="Catégories"
          placeholder="Ex. : Câbles & connectique"
          initiaux={categories}
          nbUtilisations={(nom) => produits.filter((p) => p.categorie === nom).length}
          onAjouter={(nom) => ajouterElementListe("categorie", nom)}
          onSupprimer={(nom) => supprimerElementListe("categorie", nom)}
        />
        <ListeEditable
          titre="Marques"
          placeholder="Ex. : Fronius"
          initiaux={marques}
          nbUtilisations={(nom) => produits.filter((p) => p.marque === nom).length}
          onAjouter={(nom) => ajouterElementListe("marque", nom)}
          onSupprimer={(nom) => supprimerElementListe("marque", nom)}
        />
        {/* Unités de puissance (affichées à côté des puissances des modèles) */}
        <ListeEditable
          titre="Unités de puissance"
          placeholder="Ex. : kVA"
          initiaux={unites}
          nbUtilisations={(nom) => produits.filter((p) => p.unitePuissance === nom).length}
          onAjouter={(nom) => ajouterElementListe("unite", nom)}
          onSupprimer={(nom) => supprimerElementListe("unite", nom)}
        />
      </div>
    </>
  );
}
