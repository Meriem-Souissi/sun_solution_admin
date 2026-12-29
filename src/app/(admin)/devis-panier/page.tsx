import DevisPanierList from "@/components/devisPanier/DevisPanierList";
import { devisPanier } from "@/mocks/devisPanier";
import { verifierSession } from "@/lib/session";

export const metadata = { title: "Devis (panier)" };

export default async function DevisPanierPage() {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  return <DevisPanierList demandes={devisPanier} />;
}
