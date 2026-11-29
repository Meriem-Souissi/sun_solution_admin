import { notFound } from "next/navigation";
import DevisPanierDetail from "@/components/devisPanier/DevisPanierDetail";
import { devisPanier } from "@/mocks/devisPanier";

export async function generateMetadata({ params }: PageProps<"/devis-panier/[id]">) {
  const { id } = await params;
  const demande = devisPanier.find((d) => d.id === id);
  return { title: demande ? demande.reference : "Demande introuvable" };
}

export default async function DevisPanierPage({ params }: PageProps<"/devis-panier/[id]">) {
  const { id } = await params;
  const demande = devisPanier.find((d) => d.id === id);

  // Identifiant inconnu → page 404
  if (!demande) notFound();

  return <DevisPanierDetail demande={demande} />;
}
