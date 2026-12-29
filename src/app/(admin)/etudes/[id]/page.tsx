import { notFound } from "next/navigation";
import EtudeDetail from "@/components/etudes/EtudeDetail";
import { lireParametres } from "@/lib/donnees/parametres";
import { etudes } from "@/mocks/etudes";
import { verifierSession } from "@/lib/session";

// Titre de l'onglet : « ET-2026-016 — Admin Sun Solution »
export async function generateMetadata({ params }: PageProps<"/etudes/[id]">) {
  await verifierSession(); // le titre de l'onglet montre des données client : réservé à l'admin connecté
  const { id } = await params;
  const etude = etudes.find((e) => e.id === id);
  return { title: etude ? etude.reference : "Étude introuvable" };
}

export default async function EtudePage({ params }: PageProps<"/etudes/[id]">) {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  // Dans Next.js 16, `params` est une promesse : on attend sa valeur
  const { id } = await params;
  const etude = etudes.find((e) => e.id === id);

  // Identifiant inconnu → page 404
  if (!etude) notFound();

  // Coordonnées et réglages des devis (page Paramètres), pour l'éditeur de devis
  const { entreprise, devis } = await lireParametres();

  return <EtudeDetail etude={etude} reglagesDevis={{ entreprise, devis }} />;
}
