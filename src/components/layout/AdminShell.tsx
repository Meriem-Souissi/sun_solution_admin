"use client";

import { useState, type ReactNode } from "react";
import { ToastProvider } from "@/components/ui/Toast";
import type { AdminUser, NavCounters } from "@/types";
import BarreProgression from "./BarreProgression";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

/** Structure commune : menu latéral + barre du haut + contenu. */
export default function AdminShell({
  admin,
  compteurs,
  children,
}: {
  admin: AdminUser;
  compteurs: NavCounters; // pastilles du menu latéral
  children: ReactNode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <ToastProvider>
      {/* Barre de chargement en haut de l'écran, pendant les changements de page */}
      <BarreProgression />
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} compteurs={compteurs} />
      <div className="flex min-h-screen flex-col lg:pl-68 print:pl-0">
        <Topbar admin={admin} onMenuClick={() => setMenuOpen(true)} />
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
