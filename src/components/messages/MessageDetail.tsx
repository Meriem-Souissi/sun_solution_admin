"use client";

import { useState } from "react";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Field";
import Coordonnee from "@/components/ui/Coordonnee";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { delaiReponse } from "@/lib/delai";
import { formatDateTime, initials } from "@/lib/format";
import { MESSAGE_STATUTS } from "@/lib/statuts";
import { MAINTENANT } from "@/mocks/maintenant";
import type { Message, MessageStatut } from "@/types";

/*
  Détail d'un message de contact + réponse rapide.
  - « Ouvrir dans ma messagerie » : lien mailto: qui fonctionne réellement
    (Outlook, Gmail… s'ouvre avec l'adresse, l'objet et le texte remplis).
  - « Envoyer depuis l'admin » : simulé (aucun e-mail ne part), la réponse
    est seulement ajoutée à l'historique de la page.
*/

// Modèles de réponse : le texte est construit avec le nom du client
// et le téléphone de l'entreprise (réglé dans la page Paramètres, utilisé dans la signature)
const MODELES = [
  {
    titre: "Rappel par un conseiller",
    texte: (m: Message, telephone: string) =>
      `Bonjour ${m.nom},\n\nMerci pour votre message. Un conseiller Sun Solution vous rappellera dans les plus brefs délais au ${m.telephone}.\n\nCordialement,\nL'équipe Sun Solution\n${telephone}`,
  },
  {
    titre: "Proposer l'étude",
    texte: (m: Message, telephone: string) =>
      `Bonjour ${m.nom},\n\nMerci pour votre intérêt. Pour vous proposer une solution adaptée, nous vous invitons à remplir notre demande d'étude sans engagement :\nhttps://sun-solution.vercel.app/devis\n\nCordialement,\nL'équipe Sun Solution\n${telephone}`,
  },
  {
    titre: "Demander des informations",
    texte: (m: Message, telephone: string) =>
      `Bonjour ${m.nom},\n\nAfin de préparer votre projet, pourriez-vous nous transmettre une copie de vos deux dernières factures STEG ainsi qu'une photo de votre compteur ?\n\nCordialement,\nL'équipe Sun Solution\n${telephone}`,
  },
];

export default function MessageDetail({
  message,
  telephone,
}: {
  message: Message;
  telephone: string; // téléphone de l'entreprise (page Paramètres, lu dans la base)
}) {
  const toast = useToast();

  // Ouvrir un message non lu le marque automatiquement comme « lu »
  const [statut, setStatut] = useState<MessageStatut>(message.statut === "non_lu" ? "lu" : message.statut);
  const [reponses, setReponses] = useState(message.reponses);
  const [texte, setTexte] = useState("");

  const attenteReponse = statut === "non_lu" || statut === "lu";
  const delai = attenteReponse ? delaiReponse(message.dateCreation, MAINTENANT) : null;

  /* ---------- Actions ---------- */

  function changerStatut(nouveau: MessageStatut, confirmation: string) {
    setStatut(nouveau);
    toast(`${confirmation} (démo)`);
  }

  function envoyerDepuisAdmin() {
    if (!texte.trim()) return;
    setReponses([...reponses, { id: `r${reponses.length + 1}`, texte: texte.trim(), date: MAINTENANT.toISOString() }]);
    setStatut("traite"); // une réponse envoyée = message traité
    setTexte("");
    toast("Réponse enregistrée — envoi simulé, aucun e-mail n'est parti", "info");
  }

  // Lien mailto: avec l'objet et le texte saisi (encodés pour une URL)
  const objet = encodeURIComponent("Votre message à Sun Solution");
  const lienMailto = `mailto:${message.email}?subject=${objet}&body=${encodeURIComponent(texte)}`;

  return (
    <>
      <PageHeader
        eyebrow="Message de contact"
        title={message.nom}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Messages de contact", href: "/messages" },
          { label: message.nom },
        ]}
        actions={
          <>
            <Button href={`tel:${message.telephone.replace(/\s/g, "")}`} externe variant="secondary" icon="phone">
              Appeler
            </Button>
            <Button href={`https://wa.me/${message.telephone.replace(/\D/g, "")}`} externe variant="secondary" icon="whatsapp">
              WhatsApp
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        {/* min-w-0 : la colonne peut être plus étroite que son contenu (le tableau du devis défile au lieu d'élargir la page) */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* Le message reçu */}
          <Card>
            <CardBody>
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-(--info-bg) text-sm font-bold text-(--forest-soft)">
                  {initials(message.nom)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-(--ink)">{message.nom}</p>
                  <p className="text-xs text-(--slate)">Reçu le {formatDateTime(message.dateCreation)}</p>
                </div>
              </div>
              <p className="whitespace-pre-line rounded-xl bg-(--cream) p-4 text-[15px] leading-relaxed text-(--ink)">
                {message.message}
              </p>
            </CardBody>
          </Card>

          {/* Réponse rapide */}
          <Card>
            <CardHeader title="Répondre" description={`À : ${message.email}`} />
            <CardBody className="space-y-4">
              {/* Boutons de modèles : remplissent la zone de texte */}
              <div>
                <p className="mb-2 text-xs font-semibold text-(--slate)">Modèles de réponse</p>
                <div className="flex flex-wrap gap-2">
                  {MODELES.map((modele) => (
                    <button
                      key={modele.titre}
                      type="button"
                      onClick={() => setTexte(modele.texte(message, telephone))}
                      className="rounded-full border border-(--line) bg-white px-3.5 py-1.5 text-[13px] font-medium text-(--ink) transition-colors hover:border-(--forest) hover:text-(--forest) cursor-pointer"
                    >
                      {modele.titre}
                    </button>
                  ))}
                </div>
              </div>

              <Textarea
                rows={8}
                aria-label="Votre réponse"
                placeholder="Écrivez votre réponse ou choisissez un modèle…"
                value={texte}
                onChange={(e) => setTexte(e.target.value)}
              />

              <div className="flex flex-wrap justify-end gap-2">
                <Button href={lienMailto} externe variant="secondary" icon="mail">
                  Ouvrir dans ma messagerie
                </Button>
                <Button variant="sun" icon="send" onClick={envoyerDepuisAdmin} disabled={!texte.trim()}>
                  Envoyer depuis l&apos;admin
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Historique des réponses envoyées */}
          {reponses.length > 0 && (
            <Card>
              <CardHeader title="Réponses envoyées" />
              <ul>
                {reponses.map((r) => (
                  <li key={r.id} className="border-b border-(--line) px-5 py-4 last:border-b-0">
                    <p className="mb-2 flex items-center gap-2 text-xs text-(--slate)">
                      <Icon name="send" size={13} />
                      Envoyée le {formatDateTime(r.date)}
                    </p>
                    <p className="whitespace-pre-line text-sm text-(--ink)">{r.texte}</p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Statut" />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge statut={MESSAGE_STATUTS[statut]} />
                {delai && (
                  <Badge tone={delai.tone} dot>
                    {delai.label}
                  </Badge>
                )}
              </div>

              {/* Les boutons proposés dépendent du statut actuel */}
              <div className="flex flex-col gap-2">
                {statut !== "traite" && (
                  <Button variant="primary" icon="check" onClick={() => changerStatut("traite", "Message marqué comme traité")}>
                    Marquer comme traité
                  </Button>
                )}
                {statut !== "non_lu" && statut !== "archive" && (
                  <Button variant="secondary" icon="mail" onClick={() => changerStatut("non_lu", "Message marqué comme non lu")}>
                    Marquer comme non lu
                  </Button>
                )}
                {statut === "archive" ? (
                  <Button variant="secondary" icon="inbox" onClick={() => changerStatut("lu", "Message sorti des archives")}>
                    Désarchiver
                  </Button>
                ) : (
                  <Button variant="ghost" icon="archive" onClick={() => changerStatut("archive", "Message archivé")}>
                    Archiver
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Coordonnées" />
            <CardBody className="space-y-3">
              <Coordonnee icon="phone" valeur={message.telephone} />
              <Coordonnee icon="mail" valeur={message.email} />
              <Coordonnee icon="map-pin" valeur={message.adresse} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

