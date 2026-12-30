import type { ReactNode } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { lireDonneesMenu } from "@/lib/donnees/aTraiter";
import { verifierSession } from "@/lib/session";

/*
  Layout de toutes les pages de l'admin.
  Il lit l'admin connecté pour AFFICHER son nom et son e-mail dans la barre du haut,
  les nombres des pastilles du menu latéral et la cloche « À traiter ».
  ⚠️ Ce n'est pas lui qui protège les pages : un layout n'est pas réaffiché quand on
  change de page. La protection est faite au plus près des données
  (chaque lecture de src/lib/donnees/* et chaque Server Action vérifie la session).
  Pour la même raison, les pastilles et la cloche se mettent à jour après une modification
  (revalidatePath), au rechargement, et toutes les 2 minutes (actualisation automatique, AdminShell).
*/
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { nom, email } = await verifierSession();

  // Pastilles du menu + cloche « À traiter » (même lecture que l'actualisation automatique)
  const donneesMenu = await lireDonneesMenu();

  // On ne transmet au navigateur QUE le nom et l'e-mail (et les données du menu)
  return (
    <AdminShell admin={{ nom, email }} donneesMenu={donneesMenu}>
      {children}
    </AdminShell>
  );
}
