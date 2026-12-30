import StockPage from "@/components/stock/StockPage";
import { listerReferencesDevisPanier } from "@/lib/donnees/devisPanier";
import { listerCategories, listerProduits } from "@/lib/donnees/equipements";
import { listerMouvements } from "@/lib/donnees/stock";

export const metadata = { title: "Stock" };

// /stock?produit=… : la page s'ouvre filtrée sur ce produit (lien de la fiche produit)
export default async function Page({ searchParams }: PageProps<"/stock">) {
  const { produit } = await searchParams;

  // Server Component : les 4 lectures sont lancées en même temps
  // (références des demandes panier : pour le lien « DP-… » des sorties de stock)
  const [produits, mouvements, categories, referencesDevis] = await Promise.all([
    listerProduits(),
    listerMouvements(),
    listerCategories(),
    listerReferencesDevisPanier(),
  ]);

  return (
    <StockPage
      produitsInitiaux={produits}
      mouvementsInitiaux={mouvements}
      categories={categories}
      devis={referencesDevis}
      // Un seul produit attendu : on ignore un paramètre répété (?produit=a&produit=b)
      produitIdInitial={typeof produit === "string" ? produit : undefined}
    />
  );
}
