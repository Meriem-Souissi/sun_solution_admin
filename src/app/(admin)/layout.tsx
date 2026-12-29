import type { ReactNode } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { verifierSession } from "@/lib/session";

/*
  Layout de toutes les pages de l'admin.
  Il lit l'admin connecté pour AFFICHER son nom et son e-mail dans la barre du haut.
  ⚠️ Ce n'est pas lui qui protège les pages : un layout n'est pas réaffiché quand on
  change de page. La protection est faite au plus près des données
  (src/lib/donnees/*, Server Actions, et pages encore sur les données de démo).
*/
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { nom, email } = await verifierSession();

  // On ne transmet au navigateur QUE le nom et l'e-mail
  return <AdminShell admin={{ nom, email }}>{children}</AdminShell>;
}
