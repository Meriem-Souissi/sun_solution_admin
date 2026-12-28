import EquipementsList from "@/components/equipements/EquipementsList";
import { listerCategories, listerMarques, listerProduits } from "@/lib/donnees/equipements";

export const metadata = { title: "Équipements" };

// Server Component : lit la base sur le serveur, puis passe les données à la liste
export default async function EquipementsPage() {
  // Les 3 lectures sont lancées en même temps (plus rapide que l'une après l'autre)
  const [produits, categories, marques] = await Promise.all([
    listerProduits(),
    listerCategories(),
    listerMarques(),
  ]);

  return <EquipementsList produitsInitiaux={produits} categories={categories} marques={marques} />;
}
