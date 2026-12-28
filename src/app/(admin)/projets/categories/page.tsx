import CategoriesProjets from "@/components/projets/CategoriesProjets";
import { listerCategoriesProjet, listerProjets } from "@/lib/donnees/projets";

export const metadata = { title: "Catégories de projets" };

export default async function CategoriesProjetsPage() {
  // Les projets servent à compter combien utilisent chaque catégorie
  const [categories, projets] = await Promise.all([listerCategoriesProjet(), listerProjets()]);

  return <CategoriesProjets categories={categories} projets={projets} />;
}
