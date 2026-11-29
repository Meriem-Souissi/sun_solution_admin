import DevisPanierList from "@/components/devisPanier/DevisPanierList";
import { devisPanier } from "@/mocks/devisPanier";

export const metadata = { title: "Devis (panier)" };

export default function DevisPanierPage() {
  return <DevisPanierList demandes={devisPanier} />;
}
