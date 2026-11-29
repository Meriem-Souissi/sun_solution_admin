import { notFound } from "next/navigation";
import NouveauteForm from "@/components/nouveautes/NouveauteForm";
import { nouveautes } from "@/mocks/nouveautes";

export async function generateMetadata({ params }: PageProps<"/nouveautes/[id]">) {
  const { id } = await params;
  const nouveaute = nouveautes.find((n) => n.id === id);
  return { title: nouveaute ? nouveaute.titre : "Nouveauté introuvable" };
}

export default async function ModifierNouveautePage({ params }: PageProps<"/nouveautes/[id]">) {
  const { id } = await params;
  const nouveaute = nouveautes.find((n) => n.id === id);

  // Identifiant inconnu → page 404
  if (!nouveaute) notFound();

  return <NouveauteForm nouveauteInitiale={nouveaute} />;
}
