import NouveauteForm from "@/components/nouveautes/NouveauteForm";
import { listerFichesTechniques } from "@/lib/donnees/equipements";
import { listerBadgesNouveautes } from "@/lib/donnees/nouveautes";
import { LIENS_SITE } from "@/lib/liensSite";

export const metadata = { title: "Ajouter une nouveauté" };

// Sans `nouveauteInitiale`, le formulaire est en mode « ajout »
export default async function NouvelleNouveautePage() {
  const [badges, fiches] = await Promise.all([listerBadgesNouveautes(), listerFichesTechniques()]);

  // Liens suggérés : pages du site (liste fixe) + fiches techniques des produits (base)
  return <NouveauteForm badges={badges} liens={[...LIENS_SITE, ...fiches]} />;
}
