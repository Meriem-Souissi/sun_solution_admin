"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import { changerStatutMessage, marquerCommeLu, repondreAuMessage, supprimerMessage } from "@/actions/messages";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Textarea } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/Modal";
import Coordonnee from "@/components/ui/Coordonnee";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { delaiReponse } from "@/lib/delai";
import { formatDateTime, initials } from "@/lib/format";
import { MESSAGE_STATUTS } from "@/lib/statuts";
import type { Message, MessageStatut } from "@/types";

/*
  Détail d'un message de contact (lu dans la base par la page) + réponse rapide.
  - À l'ouverture, un message « non lu » passe à « lu » dans la base (Server Action).
  - Carte « Statut » : changer le statut et supprimer, enregistrés dans la base (Server Actions).
    « Marquer comme non lu » et « Supprimer » ramènent à la liste des messages.
  - « Ouvrir dans ma messagerie » : lien mailto: qui fonctionne réellement
    (Outlook, Gmail… s'ouvre avec l'adresse, l'objet et le texte remplis).
  - « Envoyer depuis l'admin » : envoie VRAIMENT la réponse par e-mail (Server Action),
    puis l'historique « Réponses envoyées » est relu dans la base.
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
  maintenant,
}: {
  message: Message;
  telephone: string; // téléphone de l'entreprise (page Paramètres, lu dans la base)
  maintenant: string; // heure de référence (date ISO) calculée par la page, sur le serveur
}) {
  const toast = useToast();
  const router = useRouter();

  // Ouvrir un message non lu le marque automatiquement comme « lu » :
  // l'écran l'affiche tout de suite, et la base est mise à jour juste après (useEffect ci-dessous)
  const [statut, setStatut] = useState<MessageStatut>(message.statut === "non_lu" ? "lu" : message.statut);
  const [texte, setTexte] = useState("");
  // Action en cours : tous les boutons sont grisés. « envoi » = une réponse part par e-mail.
  const [enCours, setEnCours] = useState<null | "action" | "envoi">(null);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false); // fenêtre de confirmation ouverte

  // Le message était-il « non lu » à l'OUVERTURE de la page ?
  // Valeur figée (useState sans setter) : après « Marquer comme non lu », la page se réaffiche
  // avec le statut « non lu », mais il ne faut PAS le remarquer aussitôt comme lu.
  const [nonLuALOuverture] = useState(message.statut === "non_lu");

  const attenteReponse = statut === "non_lu" || statut === "lu";
  const delai = attenteReponse ? delaiReponse(message.dateCreation, new Date(maintenant)) : null;

  /* ---------- Marquer comme lu, une fois la page affichée ---------- */
  useEffect(() => {
    if (!nonLuALOuverture) return; // déjà lu, traité ou archivé à l'ouverture : rien à faire
    // Server Action (requête POST) : jamais pendant l'affichage de la page (règle de Next).
    // En cas d'échec, pas de message d'erreur : le message restera simplement « non lu »
    // dans la liste, et sera marqué à la prochaine ouverture.
    marquerCommeLu(message.id).catch(() => {});
  }, [message.id, nonLuALOuverture]);

  /* ---------- Actions ---------- */

  // Appelle une Server Action en grisant les boutons pendant l'envoi.
  // Renvoie le résultat, ou une erreur si le serveur ne répond pas.
  async function appeler(
    action: () => Promise<ResultatAction>,
    type: "action" | "envoi" = "action",
  ): Promise<ResultatAction> {
    setEnCours(type);
    try {
      return await action();
    } catch {
      return { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    } finally {
      setEnCours(null);
    }
  }

  // Retour à la liste des messages (après « non lu » ou une suppression)
  function retourALaListe() {
    demarrerChargement(); // barre de progression en haut de l'écran
    // replace (et pas push) : le bouton « Précédent » du navigateur ne ramène pas sur ce message
    router.replace("/messages");
  }

  async function changerStatut(nouveau: MessageStatut, confirmation: string) {
    const resultat = await appeler(() => changerStatutMessage(message.id, nouveau));

    // Refus ou erreur : rien ne change à l'écran
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    toast(confirmation);

    // « Non lu » : on revient à la liste, où le message est de nouveau mis en avant.
    // (Rester ici n'aurait pas de sens : on est en train de le lire.)
    if (nouveau === "non_lu") {
      retourALaListe();
      return;
    }
    setStatut(nouveau);
  }

  async function supprimer() {
    const resultat = await appeler(() => supprimerMessage(message.id));
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }
    toast(`Message de ${message.nom} supprimé`);
    retourALaListe();
  }

  async function envoyerDepuisAdmin() {
    if (!texte.trim()) return;
    const resultat = await appeler(() => repondreAuMessage(message.id, texte), "envoi");

    // Échec : le texte reste dans la zone, l'admin peut corriger ou réessayer
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : la réponse apparaît dans l'historique (relu dans la base par le serveur)
    setTexte("");
    setStatut("traite"); // une réponse envoyée = message traité (enregistré par le serveur)
    toast(`Réponse envoyée à ${message.email}`);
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
                      disabled={enCours === "envoi"} // pendant l'envoi, le texte ne doit plus changer
                      className="rounded-full border border-(--line) bg-white px-3.5 py-1.5 text-[13px] font-medium text-(--ink) transition-colors hover:border-(--forest) hover:text-(--forest) cursor-pointer disabled:pointer-events-none disabled:opacity-40"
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
                disabled={enCours === "envoi"}
              />

              <div className="flex flex-wrap justify-end gap-2">
                <Button href={lienMailto} externe variant="secondary" icon="mail">
                  Ouvrir dans ma messagerie
                </Button>
                <Button variant="sun" icon="send" onClick={envoyerDepuisAdmin} disabled={!texte.trim() || enCours !== null}>
                  {enCours === "envoi" ? "Envoi…" : "Envoyer depuis l'admin"}
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Historique des réponses envoyées */}
          {message.reponses.length > 0 && (
            <Card>
              <CardHeader title="Réponses envoyées" />
              <ul>
                {message.reponses.map((r) => (
                  <li key={r.id} className="border-b border-(--line) px-5 py-4 last:border-b-0">
                    <p className="mb-2 flex items-center gap-2 text-xs text-(--slate)">
                      <Icon name="send" size={13} />
                      Envoyée le {formatDateTime(r.date)} par {r.auteur}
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
                  <Button variant="primary" icon="check" disabled={enCours !== null} onClick={() => changerStatut("traite", "Message marqué comme traité")}>
                    Marquer comme traité
                  </Button>
                )}
                {statut !== "non_lu" && statut !== "archive" && (
                  <Button variant="secondary" icon="mail" disabled={enCours !== null} onClick={() => changerStatut("non_lu", "Message marqué comme non lu")}>
                    Marquer comme non lu
                  </Button>
                )}
                {statut === "archive" ? (
                  <Button variant="secondary" icon="inbox" disabled={enCours !== null} onClick={() => changerStatut("lu", "Message sorti des archives")}>
                    Désarchiver
                  </Button>
                ) : (
                  <Button variant="ghost" icon="archive" disabled={enCours !== null} onClick={() => changerStatut("archive", "Message archivé")}>
                    Archiver
                  </Button>
                )}
                {/* Suppression définitive : demande une confirmation */}
                <Button variant="ghost" icon="trash" disabled={enCours !== null} onClick={() => setConfirmerSuppression(true)}>
                  Supprimer
                </Button>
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

      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimer}
        title="Supprimer ce message ?"
        message={`Le message de ${message.nom} et ses réponses seront supprimés définitivement.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}

