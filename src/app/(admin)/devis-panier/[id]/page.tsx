import { notFound } from "next/navigation";
import DevisPanierDetail from "@/components/devisPanier/DevisPanierDetail";
import { lireParametres } from "@/lib/donnees/parametres";
import { devisPanier } from "@/mocks/devisPanier";
import { verifierSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/devis-panier/[id]">) {
  await verifierSession(); // le titre de l'onglet montre des données client : réservé à l'admin connecté
  const { id } = await params;
  const demande = devisPanier.find((d) => d.id === id);
  return { title: demande ? demande.reference : "Demande introuvable" };
}

export default async function DevisPanierPage({ params }: PageProps<"/devis-panier/[id]">) {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  const { id } = await params;
  const demande = devisPanier.find((d) => d.id === id);

  // Identifiant inconnu → page 404
  if (!demande) notFound();

  // Coordonnées et réglages des devis (page Paramètres), pour l'éditeur de devis
  const { entreprise, devis } = await lireParametres();

  return <DevisPanierDetail demande={demande} reglagesDevis={{ entreprise, devis }} />;
}
