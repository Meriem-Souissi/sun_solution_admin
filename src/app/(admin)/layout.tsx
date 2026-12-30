import type { ReactNode } from "react";
import AdminShell from "@/components/layout/AdminShell";
import { compterDemandesNouvelles } from "@/lib/donnees/devisPanier";
import { compterEtudesNouvelles } from "@/lib/donnees/etudes";
import { compterMessagesNonLus } from "@/lib/donnees/messages";
import { verifierSession } from "@/lib/session";
import { navCounters } from "@/mocks/admin";

/*
  Layout de toutes les pages de l'admin.
  Il lit l'admin connecté pour AFFICHER son nom et son e-mail dans la barre du haut,
  et les nombres des pastilles du menu latéral.
  ⚠️ Ce n'est pas lui qui protège les pages : un layout n'est pas réaffiché quand on
  change de page. La protection est faite au plus près des données
  (src/lib/donnees/*, Server Actions, et pages encore sur les données de démo).
  Pour la même raison, les pastilles se mettent à jour après une modification
  (revalidatePath) ou en actualisant la page, pas à chaque changement de page.
*/
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { nom, email } = await verifierSession();

  // Pastilles du menu : « Études », « Devis (panier) » et « Messages » viennent de la base
  // (lus en même temps), les autres sont encore des données de démo
  const [etudes, devisPanier, messages] = await Promise.all([
    compterEtudesNouvelles(),
    compterDemandesNouvelles(),
    compterMessagesNonLus(),
  ]);
  const compteurs = { ...navCounters, etudes, devisPanier, messages };

  // On ne transmet au navigateur QUE le nom et l'e-mail (et les nombres des pastilles)
  return (
    <AdminShell admin={{ nom, email }} compteurs={compteurs}>
      {children}
    </AdminShell>
  );
}
