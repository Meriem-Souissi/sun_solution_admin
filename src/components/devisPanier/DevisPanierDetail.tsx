"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  annulerDemandePanier,
  avancerStatutPanier,
  enregistrerDevisPanier,
  revenirEtapePrecedente,
  supprimerDemandePanier,
} from "@/actions/devisPanier";
import type { ResultatAction } from "@/actions/equipements";
import DevisEditor from "@/components/devis/DevisEditor";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import Coordonnee from "@/components/ui/Coordonnee";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDate, formatDateTime } from "@/lib/format";
import { DEVIS_PANIER_STATUTS } from "@/lib/statuts";
import { produits as produitsDemo } from "@/mocks/equipements"; // fenêtre de livraison, en démo jusqu'à l'étape P3
import type { DevisPanierDetail as Demande, DevisPanierStatut, MouvementStock, ProduitDevis, ReglagesDevis } from "@/types";
import LivraisonStock from "./LivraisonStock";

/*
  Détail d'une demande de devis envoyée depuis le panier du site (lue dans la base par la page).
  - Devis : celui enregistré dans la base ; sinon les produits et quantités du panier,
    avec les prix unitaires à saisir.
  - Le statut avance étape par étape avec un seul bouton « étape suivante »
    (+ « Revenir à l'étape précédente » en cas d'erreur, jamais depuis « Livrée »).
  - Carte « Historique » : chaque changement de statut, avec son auteur.
  - Carte « Livraison » : les vraies sorties de stock de la commande (référence DP-…).
  Statut, annulation, suppression et devis sont enregistrés dans la base (src/actions/devisPanier.ts).
  ⚠️ La fenêtre « Marquer comme livrée » reste une démo jusqu'à l'étape P3.
*/

// Pour chaque statut : l'étape suivante et le texte du bouton
const ETAPE_SUIVANTE: Partial<Record<DevisPanierStatut, { statut: DevisPanierStatut; bouton: string }>> = {
  nouvelle: { statut: "devis_envoye", bouton: "Marquer le devis comme envoyé" },
  devis_envoye: { statut: "confirmee", bouton: "Confirmer la commande" },
  confirmee: { statut: "livree", bouton: "Marquer comme livrée" },
  // « livree » et « annulee » : pas d'étape suivante
};

// Retour possible (erreur de clic) : jamais depuis « Livrée » (le stock a été retiré) ni « Annulée » (définitif)
const ETAPE_PRECEDENTE: Partial<Record<DevisPanierStatut, DevisPanierStatut>> = {
  devis_envoye: "nouvelle",
  confirmee: "devis_envoye",
};

export default function DevisPanierDetail({
  demande,
  reglagesDevis,
  produits,
  maintenant,
}: {
  demande: Demande;
  reglagesDevis: ReglagesDevis; // lus dans la base par la page, transmis à l'éditeur de devis
  produits: ProduitDevis[]; // catalogue (suggestions et stock de l'éditeur de devis)
  maintenant: string; // heure de référence calculée par la page (texte ISO)
}) {
  const toast = useToast();
  const router = useRouter();

  // Livraison de DÉMO (étape P3 à venir) : elle ne change que la page, jusqu'au rechargement
  const [livraisonDemo, setLivraisonDemo] = useState<{ sorties: MouvementStock[]; bon: string } | null>(null);

  // Données affichées : celles de la base (props). Après une action, revalidatePath()
  // fait relire la fiche par le serveur, et ces valeurs se mettent à jour toutes seules.
  const statut: DevisPanierStatut = livraisonDemo ? "livree" : demande.statut;
  const sorties = livraisonDemo ? livraisonDemo.sorties : demande.sorties;
  const bonLivraison = livraisonDemo ? livraisonDemo.bon : (demande.bonLivraison ?? "");
  const devisEnregistre = demande.devisEnregistre; // absent si le devis n'a jamais été enregistré

  // Une action est en cours : les boutons sont grisés (pas de double clic)
  const [enCours, setEnCours] = useState(false);
  // L'éditeur signale ses modifications non enregistrées (voir onModifie)
  const [devisModifie, setDevisModifie] = useState(false);
  // Fenêtres ouvertes
  const [livraisonOuverte, setLivraisonOuverte] = useState(false);
  const [confirmerAnnulation, setConfirmerAnnulation] = useState(false);
  const [confirmerRetour, setConfirmerRetour] = useState(false);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);

  const suivante = ETAPE_SUIVANTE[statut];
  const precedente = ETAPE_PRECEDENTE[statut];
  const terminee = statut === "livree" || statut === "annulee";
  const supprimable = statut === "nouvelle" || statut === "annulee";

  /* ---------- Actions (enregistrées dans la base) ---------- */

  // Appelle une Server Action en grisant les boutons, puis affiche le toast.
  // Renvoie true si l'action a réussi.
  async function appeler(action: () => Promise<ResultatAction>, confirmation: string) {
    setEnCours(true);
    let resultat: ResultatAction;
    try {
      resultat = await action();
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setEnCours(false);

    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return false;
    }
    toast(confirmation);
    return true;
  }

  // Bouton « étape suivante » : la livraison passe d'abord par la fenêtre de vérification du stock
  function passerEtapeSuivante() {
    if (!suivante) return;
    if (suivante.statut === "livree") {
      setLivraisonOuverte(true);
      return;
    }
    // Le devis doit être enregistré, sans modification en cours (le serveur le vérifie aussi)
    if (!devisEnregistre || devisModifie) {
      toast("Enregistrez d'abord le devis.", "error");
      return;
    }
    // On envoie le statut AFFICHÉ et la version du devis VUE : le serveur refuse si l'un a changé
    appeler(
      () => avancerStatutPanier(demande.id, statut, devisEnregistre.dateModification),
      `Statut mis à jour : ${DEVIS_PANIER_STATUTS[suivante.statut].label}`,
    );
  }

  function revenirEnArriere() {
    if (!precedente) return;
    appeler(
      () => revenirEtapePrecedente(demande.id, statut),
      `Statut remis à : ${DEVIS_PANIER_STATUTS[precedente].label}`,
    );
  }

  function annulerLaDemande() {
    appeler(() => annulerDemandePanier(demande.id, statut), "Demande annulée");
  }

  async function supprimerLaDemande() {
    const ok = await appeler(() => supprimerDemandePanier(demande.id), `Demande ${demande.reference} supprimée`);
    if (!ok) return;
    // Retour à la liste ; replace : « Précédent » ne ramène pas sur une fiche supprimée
    demarrerChargement();
    router.replace("/devis-panier");
  }

  // Livraison confirmée dans la fenêtre (DÉMO jusqu'à P3) : rien n'est enregistré dans la base
  function confirmerLivraison(nouvellesSorties: MouvementStock[], bon: string) {
    setLivraisonDemo({ sorties: nouvellesSorties, bon });
    setLivraisonOuverte(false);
    const n = nouvellesSorties.length;
    toast(`Commande livrée : ${n} sortie${n > 1 ? "s" : ""} de stock enregistrée${n > 1 ? "s" : ""} (démo)`);
  }

  // Devis enregistré : ses lignes. Sinon, les produits du panier, avec les prix à compléter.
  const lignesDevis = devisEnregistre
    ? demande.devis
    : demande.lignes.map((l, i) => ({
        id: `panier-${i}`,
        designation: l.produit,
        quantite: l.quantite,
        prixUnitaire: 0,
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
                  : "Les produits et quantités du panier sont repris : saisissez les prix unitaires, puis enregistrez le devis."
              }
            />
            <CardBody>
              <DevisEditor
                lignesInitiales={lignesDevis}
                // Devis déjà enregistré : SON taux ; sinon le taux par défaut des Paramètres
                tauxTvaInitial={devisEnregistre?.tauxTva}
                reglages={reglagesDevis}
                produits={produits}
                // Date du devis : celle du dernier enregistrement (aujourd'hui s'il n'a jamais été enregistré)
                date={devisEnregistre?.dateModification ?? maintenant}
                dernierEnregistrement={
                  devisEnregistre && { date: devisEnregistre.dateModification, par: devisEnregistre.enregistrePar }
                }
                // On envoie aussi la date du dernier enregistrement VU : le serveur refuse
                // si quelqu'un a enregistré ce devis entre-temps (ou si la commande a été confirmée)
                enregistrer={(lignes, tauxTva) =>
                  enregistrerDevisPanier(demande.id, devisEnregistre?.dateModification ?? null, lignes, tauxTva)
                }
                onModifie={setDevisModifie}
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
                <Button variant="primary" icon="check" className="w-full" onClick={passerEtapeSuivante} disabled={enCours}>
                  {suivante.bouton}
                </Button>
              )}

              {/* Erreur de clic : retour à l'étape précédente (avec confirmation) */}
              {precedente && (
                <Button variant="secondary" className="w-full" onClick={() => setConfirmerRetour(true)} disabled={enCours}>
                  Revenir à l&apos;étape précédente
                </Button>
              )}

              {!terminee && (
                <Button
                  variant="ghost"
                  icon="x"
                  className="w-full"
                  onClick={() => setConfirmerAnnulation(true)}
                  disabled={enCours}
                >
                  Annuler la demande
                </Button>
              )}

              {terminee && (
                <p className="text-sm text-(--slate)">
                  {statut === "livree" ? "Commande livrée : la demande est terminée." : "Cette demande a été annulée."}
                </p>
              )}

              {/* Suppression : seulement une demande « Nouvelle » (doublon, spam…) ou « Annulée » */}
              {supprimable && (
                <Button
                  variant="ghost"
                  icon="trash"
                  className="w-full text-(--terracotta)"
                  onClick={() => setConfirmerSuppression(true)}
                  disabled={enCours}
                >
                  Supprimer la demande
                </Button>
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

          {/* Historique des statuts (du plus récent au plus ancien) */}
          <Card>
            <CardHeader title="Historique" />
            <CardBody>
              <ol className="relative space-y-4 border-l-2 border-(--line) pl-5">
                {[...demande.historique].reverse().map((h, i) => (
                  <li key={`${h.statut}-${i}`} className="relative">
                    {/* Point sur la ligne verticale : doré pour l'étape la plus récente */}
                    <span
                      className={cn(
                        "absolute -left-6.75 top-1 h-3 w-3 rounded-full border-2 border-white",
                        i === 0 ? "bg-(--gold)" : "bg-(--forest-soft)",
                      )}
                    />
                    <p className="text-sm font-semibold text-(--ink)">{DEVIS_PANIER_STATUTS[h.statut].label}</p>
                    <p className="text-xs text-(--slate)">
                      {formatDate(h.date)}
                      {/* Qui a fait le changement ; la 1re étape vient du panier du site */}
                      {h.auteur ? ` · par ${h.auteur}` : h.statut === "nouvelle" ? " · reçue depuis le site" : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>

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
          produits={produitsDemo}
          onClose={() => setLivraisonOuverte(false)}
          onConfirmer={confirmerLivraison}
        />
      )}

      {/* Confirmations */}
      <ConfirmDialog
        open={confirmerAnnulation}
        onClose={() => setConfirmerAnnulation(false)}
        onConfirm={annulerLaDemande}
        title="Annuler cette demande ?"
        message={`La demande ${demande.reference} de ${demande.nom} passera au statut « Annulée ». C'est définitif : elle ne pourra plus être reprise.`}
        confirmLabel="Annuler la demande"
        danger
      />
      <ConfirmDialog
        open={confirmerRetour}
        onClose={() => setConfirmerRetour(false)}
        onConfirm={revenirEnArriere}
        title="Revenir à l'étape précédente ?"
        message={
          precedente
            ? `La demande ${demande.reference} repassera au statut « ${DEVIS_PANIER_STATUTS[precedente].label} ». Ce retour sera noté dans l'historique.`
            : ""
        }
        confirmLabel="Revenir en arrière"
      />
      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimerLaDemande}
        title="Supprimer cette demande ?"
        message={`La demande ${demande.reference} de ${demande.nom} sera supprimée définitivement, avec son historique et son devis.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
