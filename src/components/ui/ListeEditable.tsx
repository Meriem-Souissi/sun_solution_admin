"use client";

import { useState, type FormEvent } from "react";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";

/*
  Une liste de noms avec ajout et suppression.
  Utilisée pour les catégories, marques et unités des équipements, et pour les catégories de projets.
  Un nom encore utilisé (par un produit, un projet…) ne peut pas être supprimé.
*/

export default function ListeEditable({
  titre,
  placeholder,
  initiaux,
  nbUtilisations,
  motUtilisation = "produit",
}: {
  titre: string;
  placeholder: string;
  initiaux: string[];
  nbUtilisations: (nom: string) => number; // nombre d'éléments (produits, projets…) qui utilisent ce nom
  motUtilisation?: string; // « produit » ou « projet » : affiché à côté du nombre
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
    toast(`« ${nom} » ajouté (démo)`);
  }

  function supprimer(nom: string) {
    setElements(elements.filter((el) => el !== nom));
    toast(`« ${nom} » supprimé (démo)`);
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
            const nombre = nbUtilisations(nom);
            return (
              <li key={nom} className="flex items-center gap-3 border-b border-(--line) px-5 py-3 last:border-b-0">
                <span className="flex-1 text-sm font-medium text-(--ink)">{nom}</span>
                <span className="text-xs text-(--slate)">
                  {nombre} {motUtilisation}
                  {nombre > 1 ? "s" : ""}
                </span>
                {nombre === 0 ? (
                  <IconButton icon="trash" label={`Supprimer ${nom}`} danger onClick={() => supprimer(nom)} />
                ) : (
                  // Suppression impossible : le bouton est remplacé par un cadenas grisé
                  <span
                    title={`Utilisé par des ${motUtilisation}s : suppression impossible`}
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
