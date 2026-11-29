import CategoriesMarques from "@/components/equipements/CategoriesMarques";
import { CATEGORIES, MARQUES, produits } from "@/mocks/equipements";

export const metadata = { title: "Catégories & marques" };

export default function CategoriesPage() {
  return <CategoriesMarques categories={CATEGORIES} marques={MARQUES} produits={produits} />;
}
