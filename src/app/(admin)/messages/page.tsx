import MessagesList from "@/components/messages/MessagesList";
import { listerMessages } from "@/lib/donnees/messages";

export const metadata = { title: "Messages de contact" };

export default async function MessagesPage() {
  // Lecture dans la base (le contrôle de session est fait dans listerMessages)
  const messages = await listerMessages();

  // Heure de référence pour « il y a 3 h » et le délai de 48 h.
  // Calculée UNE fois ici, sur le serveur, puis transmise : le serveur et le navigateur
  // affichent ainsi exactement le même texte (pas de décalage d'une minute entre les deux).
  const maintenant = new Date().toISOString();

  return <MessagesList messages={messages} maintenant={maintenant} />;
}
