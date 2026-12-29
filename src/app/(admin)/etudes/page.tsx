import EtudesList from "@/components/etudes/EtudesList";
import { etudes } from "@/mocks/etudes";
import { verifierSession } from "@/lib/session";

export const metadata = { title: "Études" };

// La page charge les données (fictives pour l'instant) et les passe à la liste
export default async function EtudesPage() {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  return <EtudesList etudes={etudes} />;
}
