import NouveautesList from "@/components/nouveautes/NouveautesList";
import { listerNouveautes } from "@/lib/donnees/nouveautes";

export const metadata = { title: "Nouveautés" };

export default async function NouveautesPage() {
  const nouveautes = await listerNouveautes();
  return <NouveautesList nouveautesInitiales={nouveautes} />;
}
