import StockPage from "@/components/stock/StockPage";
import { devisPanier } from "@/mocks/devisPanier";
import { produits } from "@/mocks/equipements";
import { mouvementsStock } from "@/mocks/mouvementsStock";

export const metadata = { title: "Stock" };

export default function Page() {
  return <StockPage produitsInitiaux={produits} mouvementsInitiaux={mouvementsStock} devis={devisPanier} />;
}
