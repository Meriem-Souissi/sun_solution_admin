"use client";

import { useState, type FormEvent } from "react";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import type { ResultatAction } from "@/actions/equipements";

/*
  Une liste de noms avec ajout et suppression.
  Utilisée pour les catégories, marques et unités des équipements, et pour les catégories de projets.
  Un nom encore utilisé (par un produit, un projet…) ne peut pas être supprimé.

  - Avec `onAjouter` / `onSupprimer` (Server Actions) : enregistré dans la base.
  - Sans eux : simulation (démo). Toutes les listes de l'admin utilisent maintenant la base.
*/

export default function ListeEditable({
  titre,
  placeholder,
  initiaux,
  nbUtilisations,
  motUtilisation = "produit",
  onAjouter,
  onSupprimer,
}: {
  titre: string;
  placeholder: string;
  initiaux: string[];
  nbUtilisations: (nom: string) => number; // nombre d'éléments (produits, projets…) qui utilisent ce nom
  motUtilisation?: string; // « produit » ou « projet » : affiché à côté du nombre
  onAjouter?: (nom: string) => Promise<ResultatAction>; // enregistre l'ajout dans la base
  onSupprimer?: (nom: string) => Promise<ResultatAction>; // enregistre la suppression dans la base
}) {
  const toast = useToast();
  const [elements, setElements] = useState(initiaux);
  const [nouveau, setNouveau] = useState("");
  const [enCours, setEnCours] = useState(false); // true pendant un enregistrement

  /** Appelle une action (si elle existe) et renvoie true si tout s'est bien passé. */
  async function enregistrer(action: ((nom: string) => Promise<ResultatAction>) | undefined, nom: string) {
    if (!action) return true; // pas d'action = mode démo

    setEnCours(true);
    let resultat: ResultatAction;
    try {
      resultat = await action(nom);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setEnCours(false);

    if (!resultat.ok) toast(resultat.erreur, "error");
    return resultat.ok;
  }

  async function ajouter(e: FormEvent) {
    e.preventDefault(); // le formulaire ne recharge pas la page
    const nom = nouveau.trim();
    if (!nom) return;

    // Pas de doublon (sans tenir compte des majuscules) : vérifié ici pour un message immédiat,
    // et revérifié par le serveur
    if (elements.some((el) => el.toLowerCase() === nom.toLowerCase())) {
      toast(`« ${nom} » existe déjà`, "error");
      return;
    }

    if (!(await enregistrer(onAjouter, nom))) return; // refus ou erreur : on garde la saisie

    setElements((liste) => [...liste, nom]);
    setNouveau("");
    toast(onAjouter ? `« ${nom} » ajouté` : `« ${nom} » ajouté (démo)`);
  }

  async function supprimer(nom: string) {
    if (!(await enregistrer(onSupprimer, nom))) return; // refus ou erreur : le nom reste

    setElements((liste) => liste.filter((el) => el !== nom));
    toast(onSupprimer ? `« ${nom} » supprimé` : `« ${nom} » supprimé (démo)`);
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
        <Button type="submit" variant="primary" icon="plus" disabled={!nouveau.trim() || enCours}>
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
                  <IconButton
                    icon="trash"
                    label={`Supprimer ${nom}`}
                    danger
                    onClick={() => supprimer(nom)}
                    disabled={enCours}
                  />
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
