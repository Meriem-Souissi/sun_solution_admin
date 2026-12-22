import StockPage from "@/components/stock/StockPage";
import { devisPanier } from "@/mocks/devisPanier";
import { produits } from "@/mocks/equipements";
import { mouvementsStock } from "@/mocks/mouvementsStock";

export const metadata = { title: "Stock" };

// /stock?produit=… : la page s'ouvre filtrée sur ce produit (lien de la fiche produit)
export default async function Page({ searchParams }: PageProps<"/stock">) {
  const { produit } = await searchParams;

  return (
    <StockPage
      produitsInitiaux={produits}
      mouvementsInitiaux={mouvementsStock}
      devis={devisPanier}
      // Un seul produit attendu : on ignore un paramètre répété (?produit=a&produit=b)
      produitIdInitial={typeof produit === "string" ? produit : undefined}
    />
  );
}
