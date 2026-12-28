import ProjetsList from "@/components/projets/ProjetsList";
import { listerCategoriesProjet, listerProjets } from "@/lib/donnees/projets";

export const metadata = { title: "Projets & références" };

export default async function ProjetsPage() {
  // Server Component : les 2 lectures sont lancées en même temps
  const [projets, categories] = await Promise.all([listerProjets(), listerCategoriesProjet()]);

  return <ProjetsList projetsInitiaux={projets} categories={categories} />;
}
