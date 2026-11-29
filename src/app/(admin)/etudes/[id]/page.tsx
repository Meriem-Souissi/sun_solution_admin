import { notFound } from "next/navigation";
import EtudeDetail from "@/components/etudes/EtudeDetail";
import { etudes } from "@/mocks/etudes";

// Titre de l'onglet : « ET-2026-016 — Admin Sun Solution »
export async function generateMetadata({ params }: PageProps<"/etudes/[id]">) {
  const { id } = await params;
  const etude = etudes.find((e) => e.id === id);
  return { title: etude ? etude.reference : "Étude introuvable" };
}

export default async function EtudePage({ params }: PageProps<"/etudes/[id]">) {
  // Dans Next.js 16, `params` est une promesse : on attend sa valeur
  const { id } = await params;
  const etude = etudes.find((e) => e.id === id);

  // Identifiant inconnu → page 404
  if (!etude) notFound();

  return <EtudeDetail etude={etude} />;
}
