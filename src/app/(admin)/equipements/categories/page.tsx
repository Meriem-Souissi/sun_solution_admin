import CategoriesMarques from "@/components/equipements/CategoriesMarques";
import { CATEGORIES, MARQUES, UNITES, produits } from "@/mocks/equipements";

export const metadata = { title: "Catégories, marques & unités" };

export default function CategoriesPage() {
  return <CategoriesMarques categories={CATEGORIES} marques={MARQUES} unites={UNITES} produits={produits} />;
}
