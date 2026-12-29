import MessagesList from "@/components/messages/MessagesList";
import { messages } from "@/mocks/messages";
import { verifierSession } from "@/lib/session";

export const metadata = { title: "Messages de contact" };

export default async function MessagesPage() {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  return <MessagesList messages={messages} />;
}
