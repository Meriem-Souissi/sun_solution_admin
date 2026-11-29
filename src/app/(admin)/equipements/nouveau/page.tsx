import ProduitForm from "@/components/equipements/ProduitForm";

export const metadata = { title: "Ajouter un produit" };

// Sans `produitInitial`, le formulaire est en mode « ajout »
export default function NouveauProduitPage() {
  return <ProduitForm />;
}
