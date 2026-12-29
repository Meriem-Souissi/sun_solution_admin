import { notFound } from "next/navigation";
import DevisPanierDetail from "@/components/devisPanier/DevisPanierDetail";
import { lireParametres } from "@/lib/donnees/parametres";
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

  // Coordonnées et réglages des devis (page Paramètres), pour l'éditeur de devis
  const { entreprise, devis } = await lireParametres();

  return <DevisPanierDetail demande={demande} reglagesDevis={{ entreprise, devis }} />;
}
