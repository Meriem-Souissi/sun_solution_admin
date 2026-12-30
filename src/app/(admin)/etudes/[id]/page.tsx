import { notFound } from "next/navigation";
import EtudeDetail from "@/components/etudes/EtudeDetail";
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

  // Lecture dans la base (même appel que generateMetadata : une seule requête grâce à cache())
  const etude = await trouverEtude(id);

  // Identifiant inconnu → page 404
  if (!etude) notFound();

  // Coordonnées et réglages des devis (page Paramètres), pour l'éditeur de devis
  const { entreprise, devis } = await lireParametres();

  // Heure de référence pour « visite prévue » ou « effectuée » (même valeur côté serveur et navigateur)
  const maintenant = new Date().toISOString();

  return <EtudeDetail etude={etude} reglagesDevis={{ entreprise, devis }} maintenant={maintenant} />;
}
