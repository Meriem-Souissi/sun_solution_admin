import MonCompte from "@/components/compte/MonCompte";
import { compterAutresSessions, verifierSession } from "@/lib/session";

export const metadata = { title: "Mon compte" };

export default async function ComptePage() {
  // L'admin connecté (sinon → /connexion) ; seulement le nom et l'e-mail partent au navigateur
  const { nom, email } = await verifierSession();
  // Pour le bouton « Déconnecter les autres appareils »
  const autresAppareils = await compterAutresSessions();

  return <MonCompte admin={{ nom, email }} autresAppareils={autresAppareils} />;
}
