import { notFound } from "next/navigation";
import ProjetForm from "@/components/projets/ProjetForm";
import { projets } from "@/mocks/projets";

export async function generateMetadata({ params }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const projet = projets.find((p) => p.id === id);
  return { title: projet ? `${projet.titre} — ${projet.gouvernorat}` : "Projet introuvable" };
}

export default async function ModifierProjetPage({ params }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const projet = projets.find((p) => p.id === id);

  // Identifiant inconnu → page 404
  if (!projet) notFound();

  return <ProjetForm projetInitial={projet} />;
}
