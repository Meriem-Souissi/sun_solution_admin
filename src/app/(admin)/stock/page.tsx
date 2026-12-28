import StockPage from "@/components/stock/StockPage";
import { listerCategories, listerProduits } from "@/lib/donnees/equipements";
import { listerMouvements } from "@/lib/donnees/stock";
import { devisPanier } from "@/mocks/devisPanier"; // pas encore dans la base (sert au lien « DP-… » des sorties)

export const metadata = { title: "Stock" };

// /stock?produit=… : la page s'ouvre filtrée sur ce produit (lien de la fiche produit)
export default async function Page({ searchParams }: PageProps<"/stock">) {
  const { produit } = await searchParams;

  // Server Component : les 3 lectures sont lancées en même temps
  const [produits, mouvements, categories] = await Promise.all([
    listerProduits(),
    listerMouvements(),
    listerCategories(),
  ]);

  return (
    <StockPage
      produitsInitiaux={produits}
      mouvementsInitiaux={mouvements}
      categories={categories}
      devis={devisPanier}
      // Un seul produit attendu : on ignore un paramètre répété (?produit=a&produit=b)
      produitIdInitial={typeof produit === "string" ? produit : undefined}
    />
  );
}
