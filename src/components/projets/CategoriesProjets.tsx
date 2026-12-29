"use client"; // nécessaire : on passe une fonction (nbUtilisations) à ListeEditable

import { ajouterCategorieProjet, supprimerCategorieProjet } from "@/actions/projets";
import ListeEditable from "@/components/ui/ListeEditable";
import PageHeader from "@/components/ui/PageHeader";
import type { Projet } from "@/types";

/*
  Gestion des catégories de projets (filtres de la page /projets du site).
  Ajout et suppression enregistrés dans la base (Server Actions).
  Une catégorie encore utilisée par un projet ne peut pas être supprimée.
*/

export default function CategoriesProjets({
  categories,
  projets,
}: {
  categories: string[];
  projets: Projet[];
}) {
  return (
    <>
      <PageHeader
        eyebrow="Projets & références"
        title="Catégories de projets"
        description="Catégories proposées dans le formulaire projet et dans les filtres de la page Projets."
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Projets & références", href: "/projets" },
          { label: "Catégories de projets" },
        ]}
      />

      {/* Une seule carte : on limite sa largeur pour qu'elle ne s'étire pas sur tout l'écran */}
      <div className="max-w-xl">
        <ListeEditable
          titre="Catégories"
          placeholder="Ex. : Éclairage public"
          initiaux={categories}
          nbUtilisations={(nom) => projets.filter((p) => p.categorie === nom).length}
          motUtilisation="projet"
          onAjouter={ajouterCategorieProjet}
          onSupprimer={supprimerCategorieProjet}
        />
      </div>
    </>
  );
}
