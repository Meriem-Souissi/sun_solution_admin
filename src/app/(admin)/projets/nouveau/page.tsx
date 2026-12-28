import ProjetForm from "@/components/projets/ProjetForm";
import { listerCategoriesProjet } from "@/lib/donnees/projets";

export const metadata = { title: "Ajouter un projet" };

// Sans `projetInitial`, le formulaire est en mode « ajout »
export default async function NouveauProjetPage() {
  const categories = await listerCategoriesProjet();
  return <ProjetForm categories={categories} />;
}
