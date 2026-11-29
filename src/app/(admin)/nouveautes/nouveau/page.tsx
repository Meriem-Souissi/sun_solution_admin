import NouveauteForm from "@/components/nouveautes/NouveauteForm";

export const metadata = { title: "Ajouter une nouveauté" };

// Sans `nouveauteInitiale`, le formulaire est en mode « ajout »
export default function NouvelleNouveautePage() {
  return <NouveauteForm />;
}
