import ProjetForm from "@/components/projets/ProjetForm";

export const metadata = { title: "Ajouter un projet" };

// Sans `projetInitial`, le formulaire est en mode « ajout »
export default function NouveauProjetPage() {
  return <ProjetForm />;
}
