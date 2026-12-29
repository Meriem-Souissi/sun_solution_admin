import Parametres from "@/components/parametres/Parametres";
import { calculerChiffresAuto, lireParametres } from "@/lib/donnees/parametres";

export const metadata = { title: "Paramètres" };

export default async function ParametresPage() {
  // Les réglages enregistrés + les chiffres calculés depuis les projets publiés
  const [parametres, chiffresAuto] = await Promise.all([lireParametres(), calculerChiffresAuto()]);

  return <Parametres parametres={parametres} chiffresAuto={chiffresAuto} />;
}
