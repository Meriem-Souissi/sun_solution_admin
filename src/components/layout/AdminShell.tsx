"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { actualiserMenu } from "@/actions/menu";
import { ToastProvider } from "@/components/ui/Toast";
import type { AdminUser, DonneesMenu } from "@/types";
import BarreProgression from "./BarreProgression";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

// Actualisation automatique des pastilles et de la cloche : toutes les 2 minutes
const INTERVALLE_ACTUALISATION = 2 * 60 * 1000;

/**
 * Structure commune : menu latéral + barre du haut + contenu.
 * Données du menu (pastilles, cloche) :
 * - au chargement et après chaque action de l'admin : celles du layout (donneesMenu) ;
 * - entre les deux : relues toutes les 2 minutes, seulement si l'onglet est visible,
 *   et tout de suite quand on revient sur l'onglet après plus de 2 minutes.
 */
export default function AdminShell({
  admin,
  donneesMenu,
  children,
}: {
  admin: AdminUser;
  donneesMenu: DonneesMenu; // lues par le layout, sur le serveur
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  // Données affichées. Le layout envoie de nouvelles données après chaque action (revalidatePath) :
  // on les reprend alors (méthode React « garder la valeur précédente d'une prop »).
  const [donnees, setDonnees] = useState(donneesMenu);
  const [donneesLayout, setDonneesLayout] = useState(donneesMenu);
  if (donneesMenu !== donneesLayout) {
    setDonneesLayout(donneesMenu);
    // On garde toujours la lecture la plus récente (comparaison des heures de lecture)
    if (donneesMenu.maintenant >= donnees.maintenant) setDonnees(donneesMenu);
  }

  // Heure de la dernière lecture automatique (pour le retour sur l'onglet)
  const derniereLecture = useRef(0);

  useEffect(() => {
    derniereLecture.current = Date.now();

    async function actualiser() {
      if (document.visibilityState !== "visible") return; // onglet caché : on ne lit rien
      derniereLecture.current = Date.now();
      try {
        const nouvelles = await actualiserMenu();
        // null : session expirée → on garde les derniers chiffres, sans rien dire
        // (pas de redirection : l'admin est peut-être en train de taper)
        if (!nouvelles) return;
        // Une réponse lente ne doit pas remplacer une lecture plus récente
        setDonnees((actuelles) => (nouvelles.maintenant > actuelles.maintenant ? nouvelles : actuelles));
      } catch {
        // Réseau coupé ou serveur arrêté : on réessaiera à la prochaine minuterie
      }
    }

    // Retour sur l'onglet : lecture immédiate si la dernière date de plus de 2 minutes
    function auRetourSurOnglet() {
      if (document.visibilityState === "visible" && Date.now() - derniereLecture.current >= INTERVALLE_ACTUALISATION) {
        actualiser();
      }
    }

    const minuterie = setInterval(actualiser, INTERVALLE_ACTUALISATION);
    document.addEventListener("visibilitychange", auRetourSurOnglet);
    // Nettoyage quand le composant disparaît (déconnexion)
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", auRetourSurOnglet);
    };
  }, []);

  return (
    <ToastProvider>
      {/* Barre de chargement en haut de l'écran, pendant les changements de page */}
      <BarreProgression />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} compteurs={donnees.compteurs} />
      <div className="flex min-h-screen flex-col lg:pl-68 print:pl-0">
        <Topbar
          admin={admin}
          onMenuClick={() => setMenuOpen(true)}
          aTraiter={donnees.aTraiter}
          compteurs={donnees.compteurs}
          maintenant={donnees.maintenant}
        />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
        <footer className="print:hidden px-4 pb-6 text-center text-xs text-(--slate) sm:px-6 lg:px-8">
          © {new Date().getFullYear()} Sun Solution — Espace d&apos;administration interne
        </footer>
      </div>
    </ToastProvider>
  );
}
