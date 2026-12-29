import NouveauteForm from "@/components/nouveautes/NouveauteForm";
import { listerFichesTechniques } from "@/lib/donnees/equipements";
import { listerBadgesNouveautes } from "@/lib/donnees/nouveautes";
import { LIENS_SITE } from "@/lib/liensSite";

export const metadata = { title: "Ajouter une nouveauté" };

// Sans `nouveauteInitiale`, le formulaire est en mode « ajout »
export default async function NouvelleNouveautePage() {
  const [badges, fiches] = await Promise.all([listerBadgesNouveautes(), listerFichesTechniques()]);

  // Date du jour À L'HEURE DE TUNIS, calculée ici (sur le serveur) puis passée au formulaire :
  // calculée dans le navigateur, elle pourrait différer vers minuit (erreur d'hydratation de React).
  // « en-CA » (Canada, en anglais) écrit les dates au format AAAA-MM-JJ, celui du champ date.
  const dateDuJour = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(new Date());

  // Liens suggérés : pages du site (liste fixe) + fiches techniques des produits (base)
  return <NouveauteForm badges={badges} liens={[...LIENS_SITE, ...fiches]} dateDuJour={dateDuJour} />;
}
