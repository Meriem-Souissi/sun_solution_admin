import CategoriesProjets from "@/components/projets/CategoriesProjets";
import { CATEGORIES_PROJET, projets } from "@/mocks/projets";

export const metadata = { title: "Catégories de projets" };

export default function CategoriesProjetsPage() {
  return <CategoriesProjets categories={CATEGORIES_PROJET} projets={projets} />;
}
