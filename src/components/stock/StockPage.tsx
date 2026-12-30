"use client";

import Link from "next/link";
import { useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput, Select } from "@/components/ui/Field";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { correspond } from "@/lib/recherche";
import { ETAT_STOCK, etatStock, lignesStock, type EtatStock } from "@/lib/stock";
import type { MouvementStock, Produit, ReferenceDevisPanier, Tone, TypeMouvement } from "@/types";
// « as » : on renomme l'action pour ne pas la confondre avec la fonction de la page du même nom
import {
  enregistrerCorrection as enregistrerCorrectionServeur,
  enregistrerReception as enregistrerReceptionServeur,
  type ResultatMouvement,
} from "@/actions/stock";
import CorrectionInventaire, { type Correction } from "./CorrectionInventaire";
import ReceptionFournisseur, { type Reception } from "./ReceptionFournisseur";

/*
  Page Stock (gestion interne, jamais affichée sur le site).
  - Onglet « État du stock » : une ligne par modèle, avec son état (mêmes règles que la page Équipements).
  - Onglet « Mouvements »    : l'historique des entrées et sorties, du plus récent au plus ancien.
  Produits, stock et historique : lus dans la base (par la page).
  Réception et correction : enregistrées dans la base (Server Actions).
*/

// Libellé et couleur de chaque type de mouvement
const TYPES_MOUVEMENT: Record<TypeMouvement, { label: string; tone: Tone }> = {
  reception: { label: "Réception fournisseur", tone: "success" },
  sortie: { label: "Sortie (livraison)", tone: "danger" },
  correction: { label: "Correction d'inventaire", tone: "gold" },
};

// Les 3 états possibles pour UN modèle (« partielle » ne concerne qu'un produit entier)
const ETATS_MODELE: EtatStock[] = ["ok", "faible", "rupture"];

// Une ligne de l'onglet « État du stock » : un modèle (ou un produit sans modèle)
type LigneEtat = {
  cle: string;
  modele: string;
  produit: Produit;
  stock: number;
  etat: EtatStock;
};

export default function StockPage({
  produitsInitiaux,
  mouvementsInitiaux,
  categories,
  devis,
  produitIdInitial,
}: {
  produitsInitiaux: Produit[];
  mouvementsInitiaux: MouvementStock[];
  categories: string[]; // liste du filtre « Catégorie » (lue dans la base par la page)
  devis: ReferenceDevisPanier[]; // demandes panier (id + référence) : liens « DP-… » des sorties
  produitIdInitial?: string; // vient de l'adresse /stock?produit=… (lien de la fiche produit)
}) {
  const toast = useToast();
  // Copies locales, mises à jour après chaque enregistrement réussi (sans recharger la page)
  const [produits, setProduits] = useState(produitsInitiaux);
  const [mouvements, setMouvements] = useState(mouvementsInitiaux);
  const [receptionOuverte, setReceptionOuverte] = useState(false);
  const [correctionOuverte, setCorrectionOuverte] = useState(false);
  const [onglet, setOnglet] = useState<"etat" | "mouvements">("etat");

  /* ---------- Réception fournisseur ---------- */
  async function enregistrerReception(r: Reception) {
    // 1. Envoi au serveur (Server Action) : il met à jour le stock ET crée le mouvement
    let resultat: ResultatMouvement;
    try {
      resultat = await enregistrerReceptionServeur({
        produitId: r.produitId,
        modeleId: r.modeleId,
        quantite: r.quantite,
        fournisseur: r.fournisseur,
        bonLivraison: r.bonLivraison,
      });
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Erreur : la fenêtre reste ouverte, rien n'est perdu
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // 2. Succès : on met l'écran à jour (sans recharger la page)
    //    a. la quantité s'ajoute au bon modèle (ou au produit s'il n'a pas de modèle)
    setProduits((liste) =>
      liste.map((p) => {
        if (p.id !== r.produitId) return p;
        if (p.modeles.length === 0) return { ...p, stock: p.stock + r.quantite };
        return {
          ...p,
          modeles: p.modeles.map((m) => (m.id === r.modeleId ? { ...m, stock: m.stock + r.quantite } : m)),
        };
      }),
    );
    //    b. le mouvement renvoyé par le serveur (vraie date, vrai id) arrive en haut de l'historique
    const mouvementCree = resultat.mouvement;
    setMouvements((liste) => [mouvementCree, ...liste]);

    setReceptionOuverte(false);
    toast(`Réception enregistrée : +${r.quantite} ${r.modele}`);
  }

  /* ---------- Correction d'inventaire ---------- */
  async function enregistrerCorrection(c: Correction) {
    // 1. Envoi au serveur (Server Action) : il applique l'écart au stock ET crée le mouvement
    let resultat: ResultatMouvement;
    try {
      resultat = await enregistrerCorrectionServeur({
        produitId: c.produitId,
        modeleId: c.modeleId,
        ecart: c.ecart,
        motif: c.motif,
      });
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Refus (pas assez de pièces…) ou erreur : la fenêtre reste ouverte
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // 2. Succès : on met l'écran à jour (sans recharger la page)
    //    a. l'écart (+2 ou −2) s'applique au bon modèle (ou au produit s'il n'a pas de modèle)
    setProduits((liste) =>
      liste.map((p) => {
        if (p.id !== c.produitId) return p;
        if (p.modeles.length === 0) return { ...p, stock: p.stock + c.ecart };
        return {
          ...p,
          modeles: p.modeles.map((m) => (m.id === c.modeleId ? { ...m, stock: m.stock + c.ecart } : m)),
        };
      }),
    );
    //    b. le mouvement renvoyé par le serveur arrive en haut de l'historique
    const mouvementCree = resultat.mouvement;
    setMouvements((liste) => [mouvementCree, ...liste]);

    setCorrectionOuverte(false);
    toast(`Correction enregistrée : ${c.modele} (${c.ecart > 0 ? `+${c.ecart}` : `−${Math.abs(c.ecart)}`})`);
  }

  // Filtre « un seul produit » (lien depuis la fiche produit). Un id inconnu est ignoré.
  const [produitFiltreId, setProduitFiltreId] = useState(produitIdInitial ?? "");
  const produitFiltre = produits.find((p) => p.id === produitFiltreId);

  // Retirer le filtre : on nettoie aussi l'adresse, pour qu'un rechargement affiche tout le stock
  function voirToutLeStock() {
    setProduitFiltreId("");
    window.history.replaceState(null, "", "/stock");
  }

  // Filtres de l'onglet « État du stock »
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("");
  const [filtreEtat, setFiltreEtat] = useState("");

  // Filtres de l'onglet « Mouvements »
  const [rechercheMvt, setRechercheMvt] = useState("");
  const [filtreType, setFiltreType] = useState("");

  /* ---------- Une ligne par modèle ---------- */
  const lignes: LigneEtat[] = produits.flatMap((p) =>
    lignesStock(p).map((l) => ({
      cle: `${p.id}-${l.nom}`,
      modele: l.nom,
      produit: p,
      stock: l.stock,
      etat: etatStock(l.stock, p.seuilAlerte),
    })),
  );

  /* ---------- Filtrage ---------- */
  // 1. D'abord le filtre « un seul produit » (s'il y en a un)
  const lignesDuProduit = produitFiltre ? lignes.filter((l) => l.produit.id === produitFiltre.id) : lignes;
  const mouvementsDuProduit = produitFiltre ? mouvements.filter((m) => m.produitId === produitFiltre.id) : mouvements;

  /* ---------- Chiffres clés ---------- */
  // Calculés sur les lignes du produit filtré (ou sur tout le stock s'il n'y a pas de filtre)
  const nbRupture = lignesDuProduit.filter((l) => l.etat === "rupture").length;
  const nbFaible = lignesDuProduit.filter((l) => l.etat === "faible").length;
  const totalPieces = lignesDuProduit.reduce((somme, l) => somme + l.stock, 0);

  // 2. Puis les filtres de chaque onglet
  const lignesFiltrees = lignesDuProduit
    .filter((l) => {
      // Recherche : modèle, produit, catégorie, marque (sans accents ni majuscules)
      if (!correspond([l.modele, l.produit.nom, l.produit.categorie, l.produit.marque], recherche)) return false;
      if (categorie && l.produit.categorie !== categorie) return false;
      if (filtreEtat && l.etat !== filtreEtat) return false;
      return true;
    })
    // Les alertes en premier : rupture, puis stock faible, puis en stock
    .sort((a, b) => ETATS_MODELE.indexOf(b.etat) - ETATS_MODELE.indexOf(a.etat));

  const mouvementsFiltres = mouvementsDuProduit
    .filter((m) => {
      // Le produit du mouvement (pour chercher aussi par nom de produit et catégorie)
      const produit = produits.find((p) => p.id === m.produitId);
      // Recherche : modèle, produit, catégorie, référence (BL-…, DP-…), motif (fournisseur, client…)
      const champs = [m.modele, produit?.nom ?? "", produit?.categorie ?? "", m.reference ?? "", m.motif ?? "", m.bonLivraison ?? ""];
      if (!correspond(champs, rechercheMvt)) return false;
      if (filtreType && m.type !== filtreType) return false;
      return true;
    })
    // Du plus récent au plus ancien (les dates ISO se comparent comme du texte)
    .sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- Colonnes : État du stock ---------- */
  const colonnesEtat: Column<LigneEtat>[] = [
    {
      key: "modele",
      header: "Modèle",
      sortValue: (l) => l.modele,
      render: (l) => <span className="font-semibold">{l.modele}</span>,
    },
    {
      key: "produit",
      header: "Produit",
      sortValue: (l) => l.produit.nom,
      render: (l) => <LienProduit produit={l.produit} />,
    },
    {
      key: "stock",
      header: "Stock",
      className: "w-px whitespace-nowrap",
      sortValue: (l) => l.stock,
      render: (l) => <Pieces nombre={l.stock} />,
    },
    {
      key: "seuil",
      header: "Seuil",
      className: "w-px whitespace-nowrap",
      sortValue: (l) => l.produit.seuilAlerte,
      render: (l) => <span className="text-(--slate)">{l.produit.seuilAlerte}</span>,
    },
    {
      key: "etat",
      header: "État",
      className: "w-px whitespace-nowrap",
      sortValue: (l) => ETATS_MODELE.indexOf(l.etat),
      render: (l) => <PastilleEtat etat={l.etat} />,
    },
  ];

  /* ---------- Colonnes : Mouvements ---------- */
  const colonnesMvt: Column<MouvementStock>[] = [
    {
      key: "date",
      header: "Date",
      className: "w-px whitespace-nowrap",
      sortValue: (m) => m.date,
      render: (m) => <span className="text-(--slate)">{formatDate(m.date)}</span>,
    },
    {
      key: "modele",
      header: "Modèle",
      sortValue: (m) => m.modele,
      render: (m) => <span className="font-semibold">{m.modele}</span>,
    },
    {
      key: "type",
      header: "Mouvement",
      className: "w-px whitespace-nowrap",
      sortValue: (m) => m.type,
      render: (m) => <PastilleType type={m.type} />,
    },
    {
      key: "quantite",
      header: "Qté",
      className: "w-px whitespace-nowrap",
      align: "right",
      sortValue: (m) => m.quantite,
      render: (m) => <Quantite valeur={m.quantite} />,
    },
    {
      key: "reference",
      header: "Référence / motif",
      render: (m) => <ReferenceMotif mouvement={m} devis={devis} />,
    },
  ];

  const onglets = [
    { id: "etat" as const, label: "État du stock", nombre: lignesDuProduit.length },
    { id: "mouvements" as const, label: "Mouvements", nombre: mouvementsDuProduit.length },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Gestion"
        title="Stock"
        description="Stock de chaque modèle et historique des entrées et sorties. Interne à l'admin : rien n'est affiché sur le site."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Stock" }]}
        actions={
          <>
            <Button variant="secondary" icon="edit" onClick={() => setCorrectionOuverte(true)}>
              Correction d&apos;inventaire
            </Button>
            <Button variant="sun" icon="plus" onClick={() => setReceptionOuverte(true)}>
              Réception fournisseur
            </Button>
          </>
        }
      />

      {/* Fenêtre de correction : créée à chaque ouverture, donc ses champs repartent à zéro */}
      {correctionOuverte && (
        <CorrectionInventaire
          produits={produits}
          onClose={() => setCorrectionOuverte(false)}
          onValider={enregistrerCorrection}
        />
      )}

      {/* Fenêtre de réception : créée à chaque ouverture, donc ses champs repartent à zéro */}
      {receptionOuverte && (
        <ReceptionFournisseur
          produits={produits}
          onClose={() => setReceptionOuverte(false)}
          onValider={enregistrerReception}
        />
      )}

      {/* ----- Chiffres clés ----- */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Modèles suivis"
          value={lignesDuProduit.length}
          icon="archive"
          trend={produitFiltre ? produitFiltre.nom : `${produits.length} produits`}
        />
        <StatCard label="En rupture" value={nbRupture} icon="alert" accent="terracotta" trend="à commander en priorité" />
        <StatCard label="Stock faible" value={nbFaible} icon="alert" accent="gold" trend="au seuil d'alerte ou en dessous" />
        <StatCard label="Pièces en stock" value={totalPieces} icon="layers" accent="sky" trend={produitFiltre ? "de ce produit" : "tous modèles confondus"} />
      </div>

      {/* ----- Bandeau du filtre « un seul produit » ----- */}
      {produitFiltre && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-(--line) bg-(--sage) px-4 py-3 text-sm">
          <p className="text-(--ink)">
            Stock et historique de{" "}
            <Link href={`/equipements/${produitFiltre.id}`} className="font-semibold text-(--forest) hover:underline">
              {produitFiltre.nom}
            </Link>{" "}
            uniquement
          </p>
          <Button variant="secondary" size="sm" icon="x" onClick={voirToutLeStock}>
            Voir tout le stock
          </Button>
        </div>
      )}

      <Card className="overflow-hidden">
        {/* ----- Onglets ----- */}
        <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-(--line) p-4">
          {onglets.map((o) => {
            const actif = o.id === onglet;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setOnglet(o.id)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                  actif ? "bg-(--forest) text-(--cream)" : "text-(--slate) hover:bg-(--sage) hover:text-(--forest)",
                )}
              >
                {o.label}
                <span className={cn("rounded-full px-1.5 text-xs", actif ? "bg-white/20" : "bg-(--cream-2)")}>
                  {o.nombre}
                </span>
              </button>
            );
          })}
        </div>

        {onglet === "etat" ? (
          <>
            {/* ----- Filtres : état du stock ----- */}
            <div className="grid gap-3 border-b border-(--line) p-4 md:grid-cols-3">
              <SearchInput
                placeholder="Modèle, produit, catégorie, marque…"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
              />
              <Select
                aria-label="Catégorie"
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                placeholder="Toutes les catégories"
                options={categories.map((c) => ({ value: c, label: c }))}
              />
              <Select
                aria-label="État du stock"
                value={filtreEtat}
                onChange={(e) => setFiltreEtat(e.target.value)}
                placeholder="Tous les états"
                options={ETATS_MODELE.map((e) => ({ value: e, label: ETAT_STOCK[e].label }))}
              />
            </div>

            {lignesFiltrees.length === 0 ? (
              <EmptyState icon="archive" title="Aucun modèle trouvé" description="Essayez une autre recherche ou d'autres filtres." />
            ) : (
              <>
                {/* Téléphone et petite tablette (sous 960 px) : une carte par modèle, sans barre horizontale */}
                <ul className="divide-y divide-(--line) md:hidden">
                  {lignesFiltrees.map((l) => (
                    <li key={l.cle} className="space-y-1.5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-(--ink)">{l.modele}</p>
                        <PastilleEtat etat={l.etat} />
                      </div>
                      <LienProduit produit={l.produit} />
                      <p className="text-xs text-(--slate)">
                        <Pieces nombre={l.stock} /> · seuil {l.produit.seuilAlerte}
                      </p>
                    </li>
                  ))}
                </ul>
                {/* Grand écran : le tableau (tri et pagination) */}
                <div className="hidden md:block">
                  <DataTable columns={colonnesEtat} rows={lignesFiltrees} rowKey={(l) => l.cle} />
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {/* ----- Filtres : mouvements ----- */}
            <div className="grid gap-3 border-b border-(--line) p-4 md:grid-cols-2">
              <SearchInput
                placeholder="Modèle, produit, catégorie, référence, client…"
                value={rechercheMvt}
                onChange={(e) => setRechercheMvt(e.target.value)}
              />
              <Select
                aria-label="Type de mouvement"
                value={filtreType}
                onChange={(e) => setFiltreType(e.target.value)}
                placeholder="Tous les mouvements"
                options={(Object.keys(TYPES_MOUVEMENT) as TypeMouvement[]).map((t) => ({
                  value: t,
                  label: TYPES_MOUVEMENT[t].label,
                }))}
              />
            </div>

            {mouvementsFiltres.length === 0 ? (
              <EmptyState icon="archive" title="Aucun mouvement trouvé" description="Essayez une autre recherche ou un autre type." />
            ) : (
              <>
                {/* Téléphone et petite tablette : une carte par mouvement */}
                <ul className="divide-y divide-(--line) md:hidden">
                  {mouvementsFiltres.map((m) => (
                    <li key={m.id} className="space-y-1.5 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-semibold text-(--ink)">{m.modele}</p>
                        <Quantite valeur={m.quantite} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <PastilleType type={m.type} />
                        <span className="text-xs text-(--slate)">{formatDate(m.date)}</span>
                      </div>
                      <ReferenceMotif mouvement={m} devis={devis} />
                    </li>
                  ))}
                </ul>
                {/* Grand écran : le tableau */}
                <div className="hidden md:block">
                  <DataTable columns={colonnesMvt} rows={mouvementsFiltres} rowKey={(m) => m.id} />
                </div>
              </>
            )}
          </>
        )}
      </Card>
    </>
  );
}

/* ---------- Petits composants d'affichage ---------- */

// Nom du produit, avec un lien vers sa fiche dans Équipements
function LienProduit({ produit }: { produit: Produit }) {
  return (
    <Link href={`/equipements/${produit.id}`} className="text-sm text-(--forest-soft) hover:text-(--forest) hover:underline">
      {produit.nom}
    </Link>
  );
}

// « 6 pièces », « 1 pièce », « 0 pièce »
function Pieces({ nombre }: { nombre: number }) {
  return (
    <span>
      {nombre} pièce{nombre > 1 ? "s" : ""}
    </span>
  );
}

// Pastille d'état d'un modèle : En stock / Stock faible / Rupture
function PastilleEtat({ etat }: { etat: EtatStock }) {
  return (
    <Badge tone={ETAT_STOCK[etat].tone} dot>
      {ETAT_STOCK[etat].label}
    </Badge>
  );
}

// Pastille du type de mouvement : Réception / Sortie / Correction
function PastilleType({ type }: { type: TypeMouvement }) {
  return (
    <Badge tone={TYPES_MOUVEMENT[type].tone} dot>
      {TYPES_MOUVEMENT[type].label}
    </Badge>
  );
}

// Quantité avec son signe : +20 en vert, −20 en rouge
function Quantite({ valeur }: { valeur: number }) {
  return (
    <span className={cn("font-bold whitespace-nowrap", valeur > 0 ? "text-(--success)" : "text-(--terracotta)")}>
      {valeur > 0 ? `+${valeur}` : `−${Math.abs(valeur)}`}
    </span>
  );
}

// Référence (lien vers le devis pour une sortie) et motif (fournisseur, client, raison)
function ReferenceMotif({ mouvement, devis }: { mouvement: MouvementStock; devis: ReferenceDevisPanier[] }) {
  // Une référence « DP-… » correspond à un devis : on retrouve son identifiant pour faire un lien
  const devisLie = devis.find((d) => d.reference === mouvement.reference);

  return (
    <div className="text-sm">
      {mouvement.reference &&
        (devisLie ? (
          <Link href={`/devis-panier/${devisLie.id}`} className="font-semibold text-(--forest-soft) hover:text-(--forest) hover:underline">
            {mouvement.reference}
          </Link>
        ) : (
          <span className="font-semibold text-(--ink)">{mouvement.reference}</span>
        ))}
      {/* Sortie : n° du bon de livraison remis au client */}
      {mouvement.bonLivraison && <p className="text-xs text-(--ink)">Bon de livraison : {mouvement.bonLivraison}</p>}
      {mouvement.motif && <p className="text-xs text-(--slate)">{mouvement.motif}</p>}
    </div>
  );
}
