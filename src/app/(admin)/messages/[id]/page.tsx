import { notFound } from "next/navigation";
import MessageDetail from "@/components/messages/MessageDetail";
import { trouverMessage } from "@/lib/donnees/messages";
import { lireParametres } from "@/lib/donnees/parametres";

export async function generateMetadata({ params }: PageProps<"/messages/[id]">) {
  const { id } = await params;
  // Le titre de l'onglet montre le nom du client : trouverMessage vérifie la session
  const message = await trouverMessage(id);
  return { title: message ? `Message de ${message.nom}` : "Message introuvable" };
}

export default async function MessagePage({ params }: PageProps<"/messages/[id]">) {
  const { id } = await params;
  // Même appel que generateMetadata : grâce à cache(), la base n'est lue qu'une fois
  const message = await trouverMessage(id);

  // Identifiant inconnu → page 404
  if (!message) notFound();

  // Téléphone de l'entreprise (signature des modèles de réponse)
  const { entreprise } = await lireParametres();

  // Heure de référence du délai de 48 h (même principe que la liste)
  const maintenant = new Date().toISOString();

  return <MessageDetail message={message} telephone={entreprise.telephone} maintenant={maintenant} />;
}
