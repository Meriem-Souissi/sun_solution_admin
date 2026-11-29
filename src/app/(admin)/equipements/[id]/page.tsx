import { notFound } from "next/navigation";
import ProduitForm from "@/components/equipements/ProduitForm";
import { produits } from "@/mocks/equipements";

export async function generateMetadata({ params }: PageProps<"/equipements/[id]">) {
  const { id } = await params;
  const produit = produits.find((p) => p.id === id);
  return { title: produit ? produit.nom : "Produit introuvable" };
}

export default async function ModifierProduitPage({ params }: PageProps<"/equipements/[id]">) {
  const { id } = await params;
  const produit = produits.find((p) => p.id === id);

  // Identifiant inconnu → page 404
  if (!produit) notFound();

  // Avec `produitInitial`, le formulaire est en mode « modification »
  return <ProduitForm produitInitial={produit} />;
}
