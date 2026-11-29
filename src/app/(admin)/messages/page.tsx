import MessagesList from "@/components/messages/MessagesList";
import { messages } from "@/mocks/messages";

export const metadata = { title: "Messages de contact" };

export default function MessagesPage() {
  return <MessagesList messages={messages} />;
}
