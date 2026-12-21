"use client";

import { useState, type FormEvent } from "react";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import type { Produit } from "@/types";

/*
  Gestion des catégories, des marques et des unités de puissance du catalogue.
  Un élément encore utilisé par un produit ne peut pas être supprimé :
  il faut d'abord modifier ces produits.
*/

export default function CategoriesMarques({
  categories,
  marques,
  unites,
  produits,
}: {
  categories: string[];
  marques: string[];
  unites: string[];
  produits: Produit[];
}) {
  return (
    <>
      <PageHeader
        eyebrow="Équipements"
        title="Catégories, marques & unités"
        description="Listes proposées dans le formulaire produit et dans les filtres de la page Équipements."
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Équipements", href: "/equipements" },
          { label: "Catégories, marques & unités" },
        ]}
      />

      {/* 1 colonne sur téléphone, 2 sur tablette, 3 sur grand écran */}
      <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <ListeEditable
          titre="Catégories"
          placeholder="Ex. : Câbles & connectique"
          initiaux={categories}
          nbProduits={(nom) => produits.filter((p) => p.categorie === nom).length}
        />
        <ListeEditable
          titre="Marques"
          placeholder="Ex. : Fronius"
          initiaux={marques}
          nbProduits={(nom) => produits.filter((p) => p.marque === nom).length}
        />
        {/* Unités de puissance (affichées à côté des puissances des modèles) */}
        <ListeEditable
          titre="Unités de puissance"
          placeholder="Ex. : kVA"
          initiaux={unites}
          nbProduits={(nom) => produits.filter((p) => p.unitePuissance === nom).length}
        />
      </div>
    </>
  );
}

/* Une liste de noms avec ajout et suppression (utilisée pour les catégories, les marques et les unités). */
function ListeEditable({
  titre,
  placeholder,
  initiaux,
  nbProduits,
}: {
  titre: string;
  placeholder: string;
  initiaux: string[];
  nbProduits: (nom: string) => number; // nombre de produits qui utilisent ce nom
}) {
  const toast = useToast();
  const [elements, setElements] = useState(initiaux);
  const [nouveau, setNouveau] = useState("");

  function ajouter(e: FormEvent) {
    e.preventDefault(); // le formulaire ne recharge pas la page
    const nom = nouveau.trim();
    if (!nom) return;

    // Pas de doublon (sans tenir compte des majuscules)
    if (elements.some((el) => el.toLowerCase() === nom.toLowerCase())) {
      toast(`« ${nom} » existe déjà`, "error");
      return;
    }
    setElements([...elements, nom]);
    setNouveau("");
    toast(`« ${nom} » ajouté`);
  }

  function supprimer(nom: string) {
    setElements(elements.filter((el) => el !== nom));
    toast(`« ${nom} » supprimé`);
  }

  return (
    <Card>
      <CardHeader title={titre} description={`${elements.length} au total`} />

      {/* Formulaire d'ajout */}
      <form onSubmit={ajouter} className="flex gap-2 border-b border-(--line) p-4">
        <Input
          aria-label={`Nouvelle entrée : ${titre}`}
          value={nouveau}
          onChange={(e) => setNouveau(e.target.value)}
          placeholder={placeholder}
        />
        <Button type="submit" variant="primary" icon="plus" disabled={!nouveau.trim()}>
          Ajouter
        </Button>
      </form>

      {/* Liste */}
      <CardBody className="p-0">
        <ul>
          {elements.map((nom) => {
            const nombre = nbProduits(nom);
            return (
              <li key={nom} className="flex items-center gap-3 border-b border-(--line) px-5 py-3 last:border-b-0">
                <span className="flex-1 text-sm font-medium text-(--ink)">{nom}</span>
                <span className="text-xs text-(--slate)">
                  {nombre} produit{nombre > 1 ? "s" : ""}
                </span>
                {nombre === 0 ? (
                  <IconButton icon="trash" label={`Supprimer ${nom}`} danger onClick={() => supprimer(nom)} />
                ) : (
                  // Suppression impossible : le bouton est remplacé par un cadenas grisé
                  <span
                    title="Utilisé par des produits : suppression impossible"
                    className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) text-(--slate)/50"
                  >
                    <Icon name="lock" size={15} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </CardBody>
    </Card>
  );
}
