import ProduitForm from "@/components/equipements/ProduitForm";
import { compterProduits, listerCategories, listerMarques, listerUnites } from "@/lib/donnees/equipements";
import { lireParametres } from "@/lib/donnees/parametres";

export const metadata = { title: "Ajouter un produit" };

export default async function NouveauProduitPage() {
  // Listes des menus déroulants + nombre de produits (le nouveau sera placé en dernier)
  // + paramètres (seuil d'alerte proposé par défaut)
  const [categories, marques, unites, nombreProduits, parametres] = await Promise.all([
    listerCategories(),
    listerMarques(),
    listerUnites(),
    compterProduits(),
    lireParametres(),
  ]);

  // Sans `produitInitial`, le formulaire est en mode « ajout »
  return (
    <ProduitForm
      categories={categories}
      marques={marques}
      unites={unites}
      ordreNouveau={nombreProduits + 1}
      seuilAlerteDefaut={parametres.devis.seuilAlerteStock}
    />
  );
}
