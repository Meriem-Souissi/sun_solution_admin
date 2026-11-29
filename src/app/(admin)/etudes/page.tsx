import EtudesList from "@/components/etudes/EtudesList";
import { etudes } from "@/mocks/etudes";

export const metadata = { title: "Études gratuites" };

// La page charge les données (fictives pour l'instant) et les passe à la liste
export default function EtudesPage() {
  return <EtudesList etudes={etudes} />;
}
