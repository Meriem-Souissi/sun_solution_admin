import { notFound } from "next/navigation";
import NouveauteForm from "@/components/nouveautes/NouveauteForm";
import { listerFichesTechniques } from "@/lib/donnees/equipements";
import { listerBadgesNouveautes, trouverNouveaute } from "@/lib/donnees/nouveautes";
import { LIENS_SITE } from "@/lib/liensSite";

export async function generateMetadata({ params }: PageProps<"/nouveautes/[id]">) {
  const { id } = await params;
  const nouveaute = await trouverNouveaute(id); // grâce à cache(), la page ne relira pas la base
  return { title: nouveaute ? nouveaute.titre : "Nouveauté introuvable" };
}

export default async function ModifierNouveautePage({ params }: PageProps<"/nouveautes/[id]">) {
  const { id } = await params;
  const [nouveaute, badges, fiches] = await Promise.all([
    trouverNouveaute(id),
    listerBadgesNouveautes(),
    listerFichesTechniques(),
  ]);

  // Identifiant inconnu → page 404
  if (!nouveaute) notFound();

  // Liens suggérés : pages du site (liste fixe) + fiches techniques des produits (base)
  return <NouveauteForm nouveauteInitiale={nouveaute} badges={badges} liens={[...LIENS_SITE, ...fiches]} />;
}
