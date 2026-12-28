import ProduitForm from "@/components/equipements/ProduitForm";
import { compterProduits, listerCategories, listerMarques, listerUnites } from "@/lib/donnees/equipements";

export const metadata = { title: "Ajouter un produit" };

export default async function NouveauProduitPage() {
  // Listes des menus déroulants + nombre de produits (le nouveau sera placé en dernier)
  const [categories, marques, unites, nombreProduits] = await Promise.all([
    listerCategories(),
    listerMarques(),
    listerUnites(),
    compterProduits(),
  ]);

  // Sans `produitInitial`, le formulaire est en mode « ajout »
  return (
    <ProduitForm
      categories={categories}
      marques={marques}
      unites={unites}
      ordreNouveau={nombreProduits + 1}
    />
  );
}
