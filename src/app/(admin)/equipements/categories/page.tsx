import CategoriesMarques from "@/components/equipements/CategoriesMarques";
import { listerCategories, listerMarques, listerProduits, listerUnites } from "@/lib/donnees/equipements";

export const metadata = { title: "Catégories, marques & unités" };

export default async function CategoriesPage() {
  // Les produits servent à compter combien utilisent chaque catégorie, marque ou unité
  const [categories, marques, unites, produits] = await Promise.all([
    listerCategories(),
    listerMarques(),
    listerUnites(),
    listerProduits(),
  ]);

  return <CategoriesMarques categories={categories} marques={marques} unites={unites} produits={produits} />;
}
