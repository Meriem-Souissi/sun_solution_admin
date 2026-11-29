import EquipementsList from "@/components/equipements/EquipementsList";
import { produits } from "@/mocks/equipements";

export const metadata = { title: "Équipements" };

export default function EquipementsPage() {
  return <EquipementsList produitsInitiaux={produits} />;
}
