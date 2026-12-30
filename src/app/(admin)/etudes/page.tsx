import EtudesList from "@/components/etudes/EtudesList";
import { listerEtudes } from "@/lib/donnees/etudes";

export const metadata = { title: "Études" };

export default async function EtudesPage() {
  // Lecture dans la base (le contrôle de session est fait dans listerEtudes)
  const etudes = await listerEtudes();

  // Heure de référence pour les filtres « 7 derniers jours » et « ce mois-ci ».
  // Calculée UNE fois ici, sur le serveur, puis transmise : le serveur et le navigateur
  // affichent ainsi exactement le même résultat.
  const maintenant = new Date().toISOString();

  return <EtudesList etudes={etudes} maintenant={maintenant} />;
}
