import DevisPanierList from "@/components/devisPanier/DevisPanierList";
import { listerDemandesPanier } from "@/lib/donnees/devisPanier";

export const metadata = { title: "Devis (panier)" };

export default async function DevisPanierPage() {
  // Toutes les demandes, lues dans la base (contrôle de session fait dans listerDemandesPanier).
  // Chargées en une fois : les onglets, la recherche et le tri se font dans le navigateur.
  const demandes = await listerDemandesPanier();

  return <DevisPanierList demandes={demandes} />;
}
