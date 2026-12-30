import { notFound } from "next/navigation";
import DevisPanierDetail from "@/components/devisPanier/DevisPanierDetail";
import { trouverDemandePanier } from "@/lib/donnees/devisPanier";
import { listerProduitsPourDevis } from "@/lib/donnees/equipements";
import { lireParametres } from "@/lib/donnees/parametres";

// Titre de l'onglet : « DP-2026-006 — Admin Sun Solution »
export async function generateMetadata({ params }: PageProps<"/devis-panier/[id]">) {
  const { id } = await params;
  const demande = await trouverDemandePanier(id); // contrôle de session fait dans trouverDemandePanier
  return { title: demande ? demande.reference : "Demande introuvable" };
}

export default async function DevisPanierPage({ params }: PageProps<"/devis-panier/[id]">) {
  // Dans Next.js 16, `params` est une promesse : on attend sa valeur
  const { id } = await params;

  // Trois lectures EN MÊME TEMPS (Promise.all) :
  // - la demande (même appel que generateMetadata : une seule requête grâce à cache()) ;
  // - les coordonnées et réglages des devis (page Paramètres) ;
  // - les produits du catalogue (suggestions et stock de l'éditeur de devis).
  const [demande, { entreprise, devis }, produits] = await Promise.all([
    trouverDemandePanier(id),
    lireParametres(),
    listerProduitsPourDevis(),
  ]);

  // Identifiant inconnu → page 404
  if (!demande) notFound();

  // Heure de référence (date du devis jamais enregistré), calculée sur le serveur
  const maintenant = new Date().toISOString();

  return (
    <DevisPanierDetail
      demande={demande}
      reglagesDevis={{ entreprise, devis }}
      produits={produits}
      maintenant={maintenant}
    />
  );
}
