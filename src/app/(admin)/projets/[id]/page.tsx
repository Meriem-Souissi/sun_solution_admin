import { notFound } from "next/navigation";
import ProjetForm from "@/components/projets/ProjetForm";
import { listerCategoriesProjet, trouverProjet } from "@/lib/donnees/projets";

export async function generateMetadata({ params }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const projet = await trouverProjet(id); // grâce à cache(), la page ne relira pas la base
  return { title: projet ? `${projet.titre} — ${projet.gouvernorat}` : "Projet introuvable" };
}

export default async function ModifierProjetPage({ params }: PageProps<"/projets/[id]">) {
  const { id } = await params;
  const [projet, categories] = await Promise.all([trouverProjet(id), listerCategoriesProjet()]);

  // Identifiant inconnu → page 404
  if (!projet) notFound();

  return <ProjetForm projetInitial={projet} categories={categories} />;
}
