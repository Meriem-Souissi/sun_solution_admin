import { notFound } from "next/navigation";
import MessageDetail from "@/components/messages/MessageDetail";
import { lireParametres } from "@/lib/donnees/parametres";
import { messages } from "@/mocks/messages";
import { verifierSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/messages/[id]">) {
  await verifierSession(); // le titre de l'onglet montre des données client : réservé à l'admin connecté
  const { id } = await params;
  const message = messages.find((m) => m.id === id);
  return { title: message ? `Message de ${message.nom}` : "Message introuvable" };
}

export default async function MessagePage({ params }: PageProps<"/messages/[id]">) {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  const { id } = await params;
  const message = messages.find((m) => m.id === id);

  // Identifiant inconnu → page 404
  if (!message) notFound();

  // Téléphone de l'entreprise (signature des modèles de réponse)
  const { entreprise } = await lireParametres();

  return <MessageDetail message={message} telephone={entreprise.telephone} />;
}
