import { notFound } from "next/navigation";
import ProduitForm from "@/components/equipements/ProduitForm";
import { listerCategories, listerMarques, listerUnites, trouverProduit } from "@/lib/donnees/equipements";

export async function generateMetadata({ params }: PageProps<"/equipements/[id]">) {
  const { id } = await params;
  const produit = await trouverProduit(id);
  return { title: produit ? produit.nom : "Produit introuvable" };
}

export default async function ModifierProduitPage({ params }: PageProps<"/equipements/[id]">) {
  const { id } = await params;
  const produit = await trouverProduit(id); // déjà lu pour le titre → pas de 2e requête (cache)

  // Identifiant inconnu → page 404
  if (!produit) notFound();

  // Listes des menus déroulants du formulaire
  const [categories, marques, unites] = await Promise.all([
    listerCategories(),
    listerMarques(),
    listerUnites(),
  ]);

  // Avec `produitInitial`, le formulaire est en mode « modification »
  return <ProduitForm produitInitial={produit} categories={categories} marques={marques} unites={unites} />;
}
