"use client";

import Link from "next/link";
import { useState } from "react";
import DevisEditor from "@/components/devis/DevisEditor";
import { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import Coordonnee from "@/components/ui/Coordonnee";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { formatDateTime } from "@/lib/format";
import { DEVIS_PANIER_STATUTS } from "@/lib/statuts";
import { produits } from "@/mocks/equipements";
import { PRIX_DEMO } from "@/mocks/devisPanier";
import { MAINTENANT } from "@/mocks/maintenant";
import { mouvementsStock } from "@/mocks/mouvementsStock";
import type { DevisPanier, DevisPanierStatut, MouvementStock, ReglagesDevis } from "@/types";
import LivraisonStock from "./LivraisonStock";

/*
  Détail d'une demande de devis envoyée depuis le panier du site.
  - Les produits et quantités du panier sont repris dans le devis :
    il ne reste qu'à saisir les prix unitaires.
  - Le statut avance étape par étape avec un seul bouton « étape suivante ».
  - « Marquer comme livrée » vérifie d'abord le stock, puis enregistre les sorties de stock (simulées).
*/

// Pour chaque statut : l'étape suivante et le texte du bouton
const ETAPE_SUIVANTE: Partial<Record<DevisPanierStatut, { statut: DevisPanierStatut; bouton: string }>> = {
  nouvelle: { statut: "devis_envoye", bouton: "Marquer le devis comme envoyé" },
  devis_envoye: { statut: "confirmee", bouton: "Confirmer la commande" },
  confirmee: { statut: "livree", bouton: "Marquer comme livrée" },
  // « livree » et « annulee » : pas d'étape suivante
};

export default function DevisPanierDetail({
  demande,
  reglagesDevis,
}: {
  demande: DevisPanier;
  reglagesDevis: ReglagesDevis; // lus dans la base par la page, transmis à l'éditeur de devis
}) {
  const toast = useToast();
  const [statut, setStatut] = useState<DevisPanierStatut>(demande.statut);
  const [confirmerAnnulation, setConfirmerAnnulation] = useState(false);
  const [livraisonOuverte, setLivraisonOuverte] = useState(false);
  // Sorties de stock liées à cette commande (une commande déjà livrée a les siennes dans les mocks)
  const [sorties, setSorties] = useState<MouvementStock[]>(
    mouvementsStock.filter((m) => m.type === "sortie" && m.reference === demande.reference),
  );

  const suivante = ETAPE_SUIVANTE[statut];

  // Bouton « étape suivante » : la livraison passe d'abord par la fenêtre de vérification du stock
  function passerEtapeSuivante() {
    if (!suivante) return;
    if (suivante.statut === "livree") {
      setLivraisonOuverte(true);
      return;
    }
    setStatut(suivante.statut);
    toast(`Statut mis à jour : ${DEVIS_PANIER_STATUTS[suivante.statut].label} (démo)`);
  }

  // N° du bon de livraison (déjà connu pour une commande livrée de la démo)
  const [bonLivraison, setBonLivraison] = useState(sorties[0]?.bonLivraison ?? "");

  // Livraison confirmée : statut « Livrée » + sorties de stock + bon de livraison
  function confirmerLivraison(nouvellesSorties: MouvementStock[], bon: string) {
    setStatut("livree");
    setSorties(nouvellesSorties);
    setBonLivraison(bon);
    setLivraisonOuverte(false);
    const n = nouvellesSorties.length;
    toast(`Commande livrée : ${n} sortie${n > 1 ? "s" : ""} de stock enregistrée${n > 1 ? "s" : ""} (démo)`);
  }
  const terminee = statut === "livree" || statut === "annulee";

  // Lignes du panier → lignes du devis.
  // Devis déjà envoyé (démo) : on reprend ses prix ; sinon prix à 0, à compléter.
  const devisDejaEnvoye = ["devis_envoye", "confirmee", "livree"].includes(demande.statut);
  const lignesDevis = demande.lignes.map((l, i) => ({
    id: `panier-${i}`,
    designation: l.produit,
    quantite: l.quantite,
    prixUnitaire: devisDejaEnvoye ? (PRIX_DEMO[l.produit] ?? 0) : 0,
  }));

  // Commande confirmée, livrée ou annulée : le devis ne se modifie plus
  const devisVerrouille = statut === "confirmee" || terminee;

  const nombreArticles = demande.lignes.reduce((somme, l) => somme + l.quantite, 0);
  const sujetEmail = encodeURIComponent(`Votre demande de devis ${demande.reference} — Sun Solution`);

  return (
    <>
      <PageHeader
        eyebrow={demande.reference}
        title={demande.nom}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Devis (panier)", href: "/devis-panier" },
          { label: demande.reference },
        ]}
        actions={
          <>
            <Button href={`tel:${demande.telephone.replace(/\s/g, "")}`} externe variant="secondary" icon="phone">
              Appeler
            </Button>
            <Button href={`mailto:${demande.email}?subject=${sujetEmail}`} externe variant="secondary" icon="mail">
              E-mail
            </Button>
            <Button href={`https://wa.me/${demande.telephone.replace(/\D/g, "")}`} externe variant="secondary" icon="whatsapp">
              WhatsApp
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        {/* min-w-0 : la colonne peut être plus étroite que son contenu (le tableau du devis défile au lieu d'élargir la page) */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* Contenu du panier */}
          <Card>
            <CardHeader
              title="Produits demandés"
              description={`${nombreArticles} article${nombreArticles > 1 ? "s" : ""} · reçu le ${formatDateTime(demande.dateCreation)}`}
            />
            <ul>
              {demande.lignes.map((l) => (
                <li key={l.produit} className="flex items-center gap-3 border-b border-(--line) px-5 py-3.5 last:border-b-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-(--sage) text-(--forest)">
                    {/* Pastille avec la quantité */}
                    <span className="text-sm font-bold">{l.quantite}</span>
                  </span>
                  <p className="flex-1 text-sm font-medium text-(--ink)">{l.produit}</p>
                </li>
              ))}
            </ul>
          </Card>

          {/* Commentaire laissé par le client (facultatif) */}
          {demande.message && (
            <Card>
              <CardHeader title="Message du client" />
              <CardBody>
                <p className="rounded-xl bg-(--cream) p-4 text-sm leading-relaxed text-(--ink)">{demande.message}</p>
              </CardBody>
            </Card>
          )}

          {/* Devis : produits et quantités déjà remplis, prix à saisir */}
          <Card>
            <CardHeader
              title="Devis"
              description={
                devisVerrouille
                  ? "Devis verrouillé : la commande est confirmée ou terminée. Vous pouvez seulement le consulter et l'imprimer."
                  : "Les produits et quantités du panier sont repris : saisissez les prix unitaires."
              }
            />
            <CardBody>
              <DevisEditor
                lignesInitiales={lignesDevis}
                reglages={reglagesDevis}
                // En attendant la partie 2 : produits et date fictifs, pas d'enregistrement (démo)
                produits={produits}
                date={MAINTENANT.toISOString()}
                lectureSeule={devisVerrouille}
                // « DV- » + référence de la demande : DV-DP-2026-006 (jamais le même qu'une étude)
                numero={`DV-${demande.reference}`}
                client={{ nom: demande.nom, adresse: demande.adresse, telephone: demande.telephone, email: demande.email }}
              />
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Statut" />
            <CardBody className="space-y-4">
              <StatusBadge statut={DEVIS_PANIER_STATUTS[statut]} />

              {/* Bouton « étape suivante » (absent si la demande est terminée) */}
              {suivante && (
                <Button variant="primary" icon="check" className="w-full" onClick={passerEtapeSuivante}>
                  {suivante.bouton}
                </Button>
              )}

              {!terminee && (
                <Button variant="ghost" icon="x" className="w-full" onClick={() => setConfirmerAnnulation(true)}>
                  Annuler la demande
                </Button>
              )}

              {terminee && (
                <p className="text-sm text-(--slate)">
                  {statut === "livree" ? "Commande livrée : la demande est terminée." : "Cette demande a été annulée."}
                </p>
              )}
            </CardBody>
          </Card>

          {/* Livraison : bon de livraison + sorties de stock (seulement pour une commande livrée) */}
          {statut === "livree" && (
            <Card>
              <CardHeader
                title="Livraison"
                description={bonLivraison ? `Bon de livraison n° ${bonLivraison}` : "Bon de livraison non renseigné"}
              />
              <ul>
                {sorties.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 border-b border-(--line) px-5 py-3 text-sm">
                    <span className="text-(--ink)">{s.modele}</span>
                    <span className="font-bold whitespace-nowrap text-(--terracotta)">−{Math.abs(s.quantite)}</span>
                  </li>
                ))}
              </ul>
              <CardBody>
                <Link href="/stock" className="text-sm font-semibold text-(--forest-soft) hover:text-(--forest) hover:underline">
                  Voir la page Stock →
                </Link>
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Coordonnées" />
            <CardBody className="space-y-3">
              <Coordonnee icon="phone" valeur={demande.telephone} />
              <Coordonnee icon="mail" valeur={demande.email} />
              <Coordonnee icon="map-pin" valeur={demande.adresse} />
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Vérification du stock avant la livraison */}
      {livraisonOuverte && (
        <LivraisonStock
          demande={demande}
          produits={produits}
          onClose={() => setLivraisonOuverte(false)}
          onConfirmer={confirmerLivraison}
        />
      )}

      {/* Confirmation avant d'annuler */}
      <ConfirmDialog
        open={confirmerAnnulation}
        onClose={() => setConfirmerAnnulation(false)}
        onConfirm={() => {
          setStatut("annulee");
          toast("Demande annulée (démo)");
        }}
        title="Annuler cette demande ?"
        message={`La demande ${demande.reference} de ${demande.nom} passera au statut « Annulée ».`}
        confirmLabel="Annuler la demande"
        danger
      />
    </>
  );
}
