"use client";

import Link from "next/link";
import { useState } from "react";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import { SearchInput } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { cn } from "@/lib/cn";
import { telechargerCSV } from "@/lib/csv";
import { delaiReponse } from "@/lib/delai";
import { formatDateTime, formatRelative, initials } from "@/lib/format";
import { champsMessage, correspond } from "@/lib/recherche";
import { MESSAGE_STATUTS } from "@/lib/statuts";
import type { MessageResume } from "@/types";

/* Boîte de réception des messages du formulaire de contact (lus dans la base par la page). */

// Onglets : chacun garde les messages qui respectent sa condition
const ONGLETS = [
  { id: "a_traiter", label: "À traiter", garder: (m: MessageResume) => m.statut === "non_lu" || m.statut === "lu" },
  { id: "non_lu", label: "Non lus", garder: (m: MessageResume) => m.statut === "non_lu" },
  { id: "traite", label: "Traités", garder: (m: MessageResume) => m.statut === "traite" },
  { id: "archive", label: "Archivés", garder: (m: MessageResume) => m.statut === "archive" },
  { id: "tous", label: "Tous", garder: () => true },
];

export default function MessagesList({
  messages,
  maintenant,
}: {
  messages: MessageResume[]; // déjà triés du plus récent au plus ancien
  maintenant: string; // heure de référence (date ISO) calculée par la page, sur le serveur
}) {
  const [onglet, setOnglet] = useState("a_traiter");
  const reference = new Date(maintenant);
  const [recherche, setRecherche] = useState("");

  /* ---------- Filtrage : onglet + recherche ---------- */
  const ongletActif = ONGLETS.find((o) => o.id === onglet) ?? ONGLETS[0];
  const texte = recherche.trim();

  const resultats = messages
    .filter(ongletActif.garder)
    // Recherche : nom, e-mail, téléphone (sans tenir compte des accents)
    .filter((m) => correspond(champsMessage(m), recherche));

  const enRetard = messages.filter(
    (m) => (m.statut === "non_lu" || m.statut === "lu") && delaiReponse(m.dateCreation, reference).tone === "danger",
  ).length;

  function exporter() {
    telechargerCSV(
      "messages-contact.csv",
      ["Date", "Nom", "Téléphone", "E-mail", "Adresse", "Message", "Statut"],
      resultats.map((m) => [
        formatDateTime(m.dateCreation),
        m.nom,
        m.telephone,
        m.email,
        m.adresse,
        m.message,
        MESSAGE_STATUTS[m.statut].label,
      ]),
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Demandes clients"
        title="Messages de contact"
        description="Messages envoyés depuis le formulaire « Contactez-nous » du site. Engagement : réponse sous 48h ouvrées."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Messages de contact" }]}
        actions={
          <Button variant="secondary" icon="download" onClick={exporter} disabled={resultats.length === 0}>
            Exporter (CSV)
          </Button>
        }
      />

      {/* Alerte si des messages ont dépassé les 48h */}
      {enRetard > 0 && (
        <p className="mb-4 flex items-center gap-2 rounded-xl border border-(--terracotta)/30 bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
          <Icon name="clock" size={18} />
          <span>
            <strong>{enRetard} message{enRetard > 1 ? "s" : ""}</strong> attend{enRetard > 1 ? "ent" : ""} une
            réponse depuis plus de 48h.
          </span>
        </p>
      )}

      <Card className="overflow-hidden">
        {/* ----- Onglets + recherche ----- */}
        {/* Grand écran : onglets à gauche (ils passent à la ligne si besoin, jamais sous la recherche) */}
        <div className="flex flex-col gap-3 border-b border-(--line) p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="no-scrollbar flex min-w-0 gap-1 overflow-x-auto lg:flex-1 lg:flex-wrap lg:overflow-visible">
            {ONGLETS.map((o) => {
              const nombre = messages.filter(o.garder).length;
              const actif = o.id === onglet;
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setOnglet(o.id)}
                  className={cn(
                    // min-w-30 + justify-center : tous les onglets ont la même largeur (celle du plus long : « À traiter » et « Archivés »)
                    "flex min-w-30 shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                    actif ? "bg-(--forest) text-(--cream)" : "text-(--slate) hover:bg-(--sage) hover:text-(--forest)",
                  )}
                >
                  {o.label}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-xs",
                      actif ? "bg-white/20" : "bg-(--cream-2)",
                    )}
                  >
                    {nombre}
                  </span>
                </button>
              );
            })}
          </div>
          <SearchInput
            className="lg:w-64 lg:shrink-0" // largeur fixe : la recherche ne rétrécit pas
            placeholder="Nom, e-mail, téléphone…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        {/* ----- Liste des messages ----- */}
        {resultats.length === 0 ? (
          <EmptyState
            icon="inbox"
            title="Aucun message ici"
            description={texte ? "Aucun message ne correspond à votre recherche." : "Cette boîte est vide pour le moment."}
          />
        ) : (
          <ul>
            {resultats.map((m) => {
              const nonLu = m.statut === "non_lu";
              // Les messages en attente de réponse affichent le temps restant
              const attenteReponse = m.statut === "non_lu" || m.statut === "lu";
              const delai = attenteReponse ? delaiReponse(m.dateCreation, reference) : null;

              return (
                <li key={m.id} className="border-b border-(--line) last:border-b-0">
                  <Link
                    href={`/messages/${m.id}`}
                    className={cn(
                      "flex items-start gap-3 px-4 py-4 transition-colors hover:bg-(--sage)/60 sm:px-5",
                      nonLu && "bg-(--warning-bg)/40", // fond légèrement orangé si non lu
                    )}
                  >
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--info-bg) text-xs font-bold text-(--forest-soft)">
                      {initials(m.nom)}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2">
                        <p className={cn("text-sm text-(--ink)", nonLu ? "font-bold" : "font-semibold")}>{m.nom}</p>
                        {nonLu && <span className="h-2 w-2 rounded-full bg-(--gold)" aria-label="Non lu" />}
                        <span className="text-xs text-(--slate)">· {m.adresse}</span>
                      </div>
                      <p className={cn("mt-0.5 line-clamp-2 text-sm", nonLu ? "text-(--ink)" : "text-(--slate)")}>
                        {m.message}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="text-xs text-(--slate)">{formatRelative(m.dateCreation, reference)}</span>
                      {delai ? (
                        <Badge tone={delai.tone} dot>
                          {delai.label}
                        </Badge>
                      ) : (
                        <StatusBadge statut={MESSAGE_STATUTS[m.statut]} />
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

