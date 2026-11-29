import NouveautesList from "@/components/nouveautes/NouveautesList";
import { nouveautes } from "@/mocks/nouveautes";

export const metadata = { title: "Nouveautés" };

export default function NouveautesPage() {
  return <NouveautesList nouveautesInitiales={nouveautes} />;
}
