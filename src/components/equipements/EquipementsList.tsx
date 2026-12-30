"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { changerVisibilite, supprimerProduit, type ResultatAction } from "@/actions/equipements";
import Badge, { HighlightBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput, Select, Switch } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { champsProduit, correspond } from "@/lib/recherche";
import { ETAT_STOCK, etatProduit, nbEnRupture, nbStockFaible, stockTotal, type EtatStock } from "@/lib/stock";
import type { Produit } from "@/types";

/*
  Catalogue des équipements (page /equipements du site).
  La liste est lue dans la base (par la page).
  - Interrupteur « En ligne » : enregistré dans la base (Server Action).
  - Suppression avec confirmation : enregistrée dans la base (Server Action),
    refusée si le produit a un historique de stock.
*/

// Les données viennent de la page (lues dans la base) : produits + listes des filtres
export default function EquipementsList({
  produitsInitiaux,
  categories,
  marques,
}: {
  produitsInitiaux: Produit[];
  categories: string[];
  marques: string[];
}) {
  const toast = useToast();
  const [produits, setProduits] = useState(produitsInitiaux);
  const [aSupprimer, setASupprimer] = useState<Produit | null>(null);
  // Produit en cours d'enregistrement (visibilité ou suppression), null = aucun
  const [idEnCours, setIdEnCours] = useState<string | null>(null);

  // Filtres ("" = pas de filtre)
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("");
  const [marque, setMarque] = useState("");
  const [visibilite, setVisibilite] = useState("");
  const [filtreStock, setFiltreStock] = useState(""); // "ok", "faible", "partielle" ou "rupture"

  /* ---------- Filtrage ---------- */
  const resultats = produits
    .filter((p) => {
      // Recherche : nom du produit, catégorie, marque (sans tenir compte des accents)
      if (!correspond(champsProduit(p), recherche)) return false;
      if (categorie && p.categorie !== categorie) return false;
      if (marque && p.marque !== marque) return false;
      if (visibilite && p.visibilite !== visibilite) return false;
      if (filtreStock && etatProduit(p) !== filtreStock) return false;
      return true;
    })
    .sort((a, b) => a.ordre - b.ordre); // même ordre que sur le site

  const nbEnLigne = produits.filter((p) => p.visibilite === "en_ligne").length;

  /* ---------- Actions ---------- */

  // Interrupteur : en ligne ↔ masqué (enregistré dans la base par une Server Action)
  async function basculerVisibilite(produit: Produit, enLigne: boolean) {
    setIdEnCours(produit.id); // désactive cet interrupteur pendant l'enregistrement

    let resultat: ResultatAction;
    try {
      resultat = await changerVisibilite(produit.id, enLigne); // appel au serveur (comme une fonction normale)
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setIdEnCours(null);

    // Échec : on ne change rien à l'écran, l'interrupteur reste à sa place
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : on met à jour la liste affichée.
    // (liste) => … : on part toujours de la liste la plus récente (si plusieurs clics rapides)
    setProduits((liste) =>
      liste.map((p) => (p.id === produit.id ? { ...p, visibilite: enLigne ? "en_ligne" : "masque" } : p)),
    );
    toast(enLigne ? `« ${produit.nom} » est visible sur le site` : `« ${produit.nom} » est masqué sur le site`);
  }

  // Suppression (après confirmation), enregistrée dans la base par une Server Action
  async function supprimer(produit: Produit) {
    setIdEnCours(produit.id); // désactive les boutons de ce produit pendant la suppression

    let resultat: ResultatAction;
    try {
      resultat = await supprimerProduit(produit.id);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setIdEnCours(null);

    // Refus (historique de stock…) ou erreur : le produit reste dans la liste
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : on retire le produit de la liste affichée
    setProduits((liste) => liste.filter((p) => p.id !== produit.id));
    toast(`« ${produit.nom} » supprimé`);
  }

  /* ---------- Colonnes du tableau ---------- */
  const colonnes: Column<Produit>[] = [
    {
      key: "ordre",
      header: "N°",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => p.ordre,
      render: (p) => <span className="text-xs font-semibold text-(--slate)">{p.ordre}</span>,
    },
    {
      key: "produit",
      header: "Produit",
      // Pas de largeur minimale : le nom passe à la ligne si la place manque (pas de barre horizontale)
      sortValue: (p) => p.nom,
      render: (p) => (
        <Link href={`/equipements/${p.id}`} className="group flex items-center gap-3">
          <Image
            src={p.image}
            alt=""
            width={48}
            height={48}
            // Cachée entre 1024 et 1279 px (lg:max-xl:hidden) : le menu de gauche y prend de la place,
            // et sans la photo toutes les colonnes tiennent sans barre horizontale
            className="h-12 w-12 shrink-0 rounded-lg border border-(--line) object-cover lg:max-xl:hidden"
          />
          <div className="min-w-0">
            <p className="font-semibold group-hover:text-(--forest)">{p.nom}</p>
            <p className="mt-0.5 text-xs text-(--slate)">{p.marque}</p>
            <BadgeProduit badge={p.badge} />
          </div>
        </Link>
      ),
    },
    {
      key: "categorie",
      header: "Catégorie",
      className: "whitespace-nowrap",
      hideOnMobile: true,
      sortValue: (p) => p.categorie,
      render: (p) => p.categorie,
    },
    {
      key: "stock",
      header: "Stock",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => stockTotal(p),
      render: (p) => <ResumeStock produit={p} />,
    },
    {
      key: "visibilite",
      header: "En ligne",
      className: "w-px whitespace-nowrap",
      sortValue: (p) => p.visibilite,
      render: (p) => (
        <Switch
          checked={p.visibilite === "en_ligne"}
          onChange={(enLigne) => basculerVisibilite(p, enLigne)}
          disabled={idEnCours === p.id}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      className: "w-px whitespace-nowrap",
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Link
            href={`/equipements/${p.id}`}
            aria-label={`Modifier ${p.nom}`}
            title="Modifier"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
          >
            {/* Même apparence qu'un IconButton, mais c'est un lien */}
            <Icon name="edit" size={16} />
          </Link>
          <IconButton
            icon="trash"
            label={`Supprimer ${p.nom}`}
            danger
            onClick={() => setASupprimer(p)}
            disabled={idEnCours === p.id}
          />
        </div>
      ),
    },
  ];

  const filtresActifs = recherche || categorie || marque || visibilite || filtreStock;

  return (
    <>
      <PageHeader
        eyebrow="Contenu du site"
        title="Équipements"
        description={`Produits affichés sur la page « Équipements » du site — ${nbEnLigne} en ligne sur ${produits.length}.`}
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Équipements" }]}
        actions={
          <>
            <Button href="/equipements/categories" variant="secondary" icon="layers">
              Catégories, marques & unités
            </Button>
            <Button href="/equipements/nouveau" variant="sun" icon="plus">
              Ajouter un produit
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        {/* ----- Filtres ----- */}
        {/* 4 filtres → 4 colonnes sur grand écran (ils prennent toute la largeur, sans texte coupé) */}
        <div className="grid gap-3 border-b border-(--line) p-4 md:grid-cols-2 xl:grid-cols-4">
          <SearchInput
            className="md:col-span-2 xl:col-span-4" // recherche sur toute la largeur
            placeholder="Nom du produit, catégorie, marque…"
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
            aria-label="Marque"
            value={marque}
            onChange={(e) => setMarque(e.target.value)}
            placeholder="Toutes les marques"
            options={marques.map((m) => ({ value: m, label: m }))}
          />
          <Select
            aria-label="Visibilité"
            value={visibilite}
            onChange={(e) => setVisibilite(e.target.value)}
            placeholder="En ligne et masqués"
            options={[
              { value: "en_ligne", label: "En ligne" },
              { value: "masque", label: "Masqués" },
            ]}
          />
          <Select
            aria-label="État du stock"
            value={filtreStock}
            onChange={(e) => setFiltreStock(e.target.value)}
            placeholder="Tous les stocks"
            options={(Object.keys(ETAT_STOCK) as EtatStock[]).map((e) => ({ value: e, label: ETAT_STOCK[e].label }))}
          />
        </div>

        {resultats.length === 0 ? (
          <EmptyState
            icon="panel"
            title="Aucun produit trouvé"
            description={filtresActifs ? "Essayez une autre recherche ou d'autres filtres." : "Le catalogue est vide."}
            action={
              <Button href="/equipements/nouveau" variant="sun" icon="plus">
                Ajouter un produit
              </Button>
            }
          />
        ) : (
          <>
            {/* ----- Téléphone et petite tablette (sous 960 px) : une carte par produit, tout est visible sans défiler ----- */}
            <ul className="divide-y divide-(--line) md:hidden">
              {resultats.map((p) => (
                <li key={p.id} className="space-y-3 p-4">
                  <Link href={`/equipements/${p.id}`} className="flex gap-3">
                    <Image
                      src={p.image}
                      alt=""
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-lg border border-(--line) object-cover"
                    />
                    <div className="min-w-0">
                      <p className="text-xs text-(--slate)">
                        N° {p.ordre} · {p.categorie}
                      </p>
                      <p className="font-semibold text-(--ink)">{p.nom}</p>
                      <p className="mt-0.5 text-xs text-(--slate)">{p.marque}</p>
                      <BadgeProduit badge={p.badge} />
                    </div>
                  </Link>
                  <ResumeStock produit={p} />
                  {/* En ligne + actions sur la même ligne */}
                  <div className="flex items-center justify-between gap-3">
                    <Switch
                      checked={p.visibilite === "en_ligne"}
                      onChange={(enLigne) => basculerVisibilite(p, enLigne)}
                      label={p.visibilite === "en_ligne" ? "En ligne" : "Masqué"}
                      disabled={idEnCours === p.id}
                    />
                    <div className="flex gap-1.5">
                      <Link
                        href={`/equipements/${p.id}`}
                        aria-label={`Modifier ${p.nom}`}
                        title="Modifier"
                        className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
                      >
                        <Icon name="edit" size={16} />
                      </Link>
                      <IconButton
                        icon="trash"
                        label={`Supprimer ${p.nom}`}
                        danger
                        onClick={() => setASupprimer(p)}
                        disabled={idEnCours === p.id}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* ----- Grand écran (960 px et plus) : le tableau ----- */}
            <div className="hidden md:block">
              <DataTable columns={colonnes} rows={resultats} rowKey={(p) => p.id} />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={aSupprimer !== null}
        onClose={() => setASupprimer(null)}
        onConfirm={() => aSupprimer && supprimer(aSupprimer)}
        title="Supprimer ce produit ?"
        message={`« ${aSupprimer?.nom ?? ""} » sera retiré du catalogue et de la page Équipements du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}

/*
  Résumé du stock d'un produit (utilisé dans le tableau et dans les cartes du téléphone) :
  - pastille : En stock, « X modèle(s) en stock faible », « X modèle(s) en rupture » ou Rupture (tout à 0) ;
  - en dessous : modèles disponibles, puis nombre de pièces (sur 2 lignes pour rester étroit).
*/
function ResumeStock({ produit }: { produit: Produit }) {
  const etatCle = etatProduit(produit);
  const etat = ETAT_STOCK[etatCle];
  const total = stockTotal(produit);
  // Modèles disponibles = modèles avec au moins 1 pièce en stock
  const disponibles = produit.modeles.filter((m) => m.stock > 0).length;
  const s = disponibles > 1 ? "s" : ""; // pluriel de « modèle » et « disponible »

  // Texte de la pastille : le nombre exact de modèles concernés
  let libelle = etat.label; // « En stock », « Rupture », ou « Stock faible » pour un produit sans modèle
  if (etatCle === "partielle") {
    const n = nbEnRupture(produit);
    libelle = `${n} modèle${n > 1 ? "s" : ""} en rupture`;
  } else if (etatCle === "faible" && produit.modeles.length > 0) {
    const n = nbStockFaible(produit);
    libelle = `${n} modèle${n > 1 ? "s" : ""} en stock faible`;
  }

  return (
    <div className="space-y-1">
      <Badge tone={etat.tone} dot>
        {libelle}
      </Badge>
      <p className="text-xs leading-snug text-(--slate)">
        {/* Ex. : « 3 modèles sur 4 disponibles », puis « 66 pièces » (sans modèle : seulement les pièces) */}
        {produit.modeles.length > 0 && (
          <span className="block">
            {disponibles} modèle{s} sur {produit.modeles.length} disponible{s}
          </span>
        )}
        <span className="block">
          {total} pièce{total > 1 ? "s" : ""}
        </span>
      </p>
    </div>
  );
}

/*
  Badge commercial du produit, toujours sur sa propre ligne sous la marque.
  « Top Vente » en dégradé orange (comme sur le site), les autres plus discrets.
*/
function BadgeProduit({ badge }: { badge?: string }) {
  if (!badge) return null;
  return (
    <div className="mt-1">
      {badge.toLowerCase() === "top vente" ? (
        <HighlightBadge>{badge}</HighlightBadge>
      ) : (
        <Badge tone="forest">{badge}</Badge>
      )}
    </div>
  );
}
