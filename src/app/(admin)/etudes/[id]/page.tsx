import { notFound } from "next/navigation";
import EtudeDetail from "@/components/etudes/EtudeDetail";
import { listerProduitsPourDevis } from "@/lib/donnees/equipements";
import { trouverEtude } from "@/lib/donnees/etudes";
import { lireParametres } from "@/lib/donnees/parametres";

// Titre de l'onglet : « ET-2026-016 — Admin Sun Solution »
export async function generateMetadata({ params }: PageProps<"/etudes/[id]">) {
  const { id } = await params;
  const etude = await trouverEtude(id); // contrôle de session fait dans trouverEtude
  return { title: etude ? etude.reference : "Étude introuvable" };
}

export default async function EtudePage({ params }: PageProps<"/etudes/[id]">) {
  // Dans Next.js 16, `params` est une promesse : on attend sa valeur
  const { id } = await params;

  // Trois lectures EN MÊME TEMPS (Promise.all) :
  // - l'étude (même appel que generateMetadata : une seule requête grâce à cache()) ;
  // - les coordonnées et réglages des devis (page Paramètres) ;
  // - les produits du catalogue (suggestions et stock de l'éditeur de devis).
  const [etude, { entreprise, devis }, produits] = await Promise.all([
    trouverEtude(id),
    lireParametres(),
    listerProduitsPourDevis(),
  ]);

  // Identifiant inconnu → page 404
  if (!etude) notFound();

  // Heure de référence pour « visite prévue » ou « effectuée » (même valeur côté serveur et navigateur)
  const maintenant = new Date().toISOString();

  return <EtudeDetail etude={etude} reglagesDevis={{ entreprise, devis }} produits={produits} maintenant={maintenant} />;
}
