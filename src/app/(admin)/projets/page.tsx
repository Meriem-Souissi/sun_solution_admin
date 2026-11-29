import ProjetsList from "@/components/projets/ProjetsList";
import { projets } from "@/mocks/projets";

export const metadata = { title: "Projets & références" };

export default function ProjetsPage() {
  return <ProjetsList projetsInitiaux={projets} />;
}
