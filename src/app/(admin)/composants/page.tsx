import type { Metadata } from "next";
import ComponentsShowcase from "@/components/showcase/ComponentsShowcase";

export const metadata: Metadata = { title: "Composants" };

export default function ComposantsPage() {
  return <ComponentsShowcase />;
}
