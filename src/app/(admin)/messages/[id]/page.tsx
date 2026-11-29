import { notFound } from "next/navigation";
import MessageDetail from "@/components/messages/MessageDetail";
import { messages } from "@/mocks/messages";

export async function generateMetadata({ params }: PageProps<"/messages/[id]">) {
  const { id } = await params;
  const message = messages.find((m) => m.id === id);
  return { title: message ? `Message de ${message.nom}` : "Message introuvable" };
}

export default async function MessagePage({ params }: PageProps<"/messages/[id]">) {
  const { id } = await params;
  const message = messages.find((m) => m.id === id);

  // Identifiant inconnu → page 404
  if (!message) notFound();

  return <MessageDetail message={message} />;
}
