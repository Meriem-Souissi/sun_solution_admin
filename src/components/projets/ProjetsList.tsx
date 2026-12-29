"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import { changerStatut, supprimerProjet } from "@/actions/projets";
import { StatusBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, StatCard } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatPuissance } from "@/lib/format";
import { correspond } from "@/lib/recherche";
import { PUBLICATION_STATUTS } from "@/lib/statuts";
import type { CategorieProjet, Projet } from "@/types";

/*
  Projets & références (page /projets du site).
  Les chiffres clés en haut sont calculés à partir des projets PUBLIÉS :
  ce sont eux qui alimentent « +X installations » et « xx MW » sur le site.
*/

export default function ProjetsList({
  projetsInitiaux,
  categories,
}: {
  projetsInitiaux: Projet[];
  categories: string[]; // boutons du filtre (lus dans la base par la page)
}) {
  const toast = useToast();
  const [projets, setProjets] = useState(projetsInitiaux);
  const [categorie, setCategorie] = useState<"toutes" | CategorieProjet>("toutes");
  const [recherche, setRecherche] = useState("");
  const [aSupprimer, setASupprimer] = useState<Projet | null>(null);
  // Projet en cours d'enregistrement : ses boutons sont désactivés (pas de double clic)
  const [idEnCours, setIdEnCours] = useState<string | null>(null);

  /* ---------- Chiffres clés (projets publiés uniquement) ---------- */
  const publies = projets.filter((p) => p.statut === "publie");
  const puissanceTotale = publies.reduce((somme, p) => somme + p.puissanceKwc, 0);
  // new Set(...) garde chaque gouvernorat une seule fois
  const nbGouvernorats = new Set(publies.map((p) => p.gouvernorat)).size;

  /* ---------- Filtrage ---------- */
  const resultats = projets.filter((p) => {
    if (categorie !== "toutes" && p.categorie !== categorie) return false;
    // Recherche : titre, gouvernorat, catégorie (sans tenir compte des accents)
    return correspond([p.titre, p.gouvernorat, p.categorie], recherche);
  });

  /* ---------- Actions ---------- */
  // Publier / repasser en brouillon, enregistré dans la base par une Server Action
  async function basculerStatut(projet: Projet) {
    const nouveauStatut = projet.statut === "publie" ? "brouillon" : "publie";
    setIdEnCours(projet.id); // désactive les boutons de ce projet pendant l'envoi

    let resultat: ResultatAction;
    try {
      resultat = await changerStatut(projet.id, nouveauStatut); // on envoie le statut VOULU
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setIdEnCours(null);

    // Échec : on ne change rien à l'écran
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : on met à jour la liste affichée (en partant de la liste la plus récente)
    setProjets((liste) => liste.map((p) => (p.id === projet.id ? { ...p, statut: nouveauStatut } : p)));
    toast(nouveauStatut === "publie" ? `« ${projet.titre} » est publié sur le site` : `« ${projet.titre} » est repassé en brouillon`);
  }

  // Suppression (après confirmation), enregistrée dans la base par une Server Action
  async function supprimer(projet: Projet) {
    setIdEnCours(projet.id);

    let resultat: ResultatAction;
    try {
      resultat = await supprimerProjet(projet.id);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setIdEnCours(null);

    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    setProjets((liste) => liste.filter((p) => p.id !== projet.id));
    toast(`« ${projet.titre} » supprimé`);
  }

  return (
    <>
      <PageHeader
        eyebrow="Contenu du site"
        title="Projets & références"
        description="Réalisations affichées sur la page « Projets » du site."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Projets & références" }]}
        actions={
          <>
            {/* Même principe que « Catégories, marques & unités » des équipements */}
            <Button href="/projets/categories" variant="secondary" icon="layers">
              Catégories
            </Button>
            <Button href="/projets/nouveau" variant="sun" icon="plus">
              Ajouter un projet
            </Button>
          </>
        }
      />

      {/* ----- Chiffres clés calculés automatiquement ----- */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Installations réalisées" value={publies.length} icon="briefcase" trend="projets publiés" />
        <StatCard label="Puissance cumulée" value={formatPuissance(puissanceTotale)} icon="sun" accent="gold" />
        <StatCard label="Gouvernorats" value={nbGouvernorats} icon="map-pin" accent="sky" trend="couverts par nos réalisations" />
      </div>
      <p className="mt-2 mb-6 flex items-center gap-1.5 text-xs text-(--slate)">
        <Icon name="info" size={13} className="shrink-0" />
        Calculés à partir des projets publiés. Ils pourront remplacer les textes provisoires « +X installations » et
        « xx MW » de la page d&apos;accueil.
      </p>

      <Card className="overflow-hidden">
        {/* ----- Filtres : catégories + recherche ----- */}
        {/* Mobile : catégories défilables sur une ligne, recherche en dessous.
            Grand écran : catégories à gauche (elles passent à la ligne si besoin), recherche à droite.
            min-w-0 + flex-1 : les catégories prennent la place restante sans jamais passer sous la recherche. */}
        <div className="flex flex-col gap-3 border-b border-(--line) p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="no-scrollbar flex min-w-0 gap-1 overflow-x-auto xl:flex-1 xl:flex-wrap xl:overflow-visible">
            {(["toutes", ...categories] as const).map((c) => {
              const nombre = c === "toutes" ? projets.length : projets.filter((p) => p.categorie === c).length;
              const actif = c === categorie;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategorie(c)}
                  className={cn(
                    // min-w-36 + justify-center : tous les boutons ont la même largeur (texte centré).
                    // Un nom plus long que prévu élargit son bouton au lieu d'être coupé.
                    "flex min-w-36 shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors cursor-pointer",
                    actif ? "bg-(--forest) text-(--cream)" : "text-(--slate) hover:bg-(--sage) hover:text-(--forest)",
                  )}
                >
                  {c === "toutes" ? "Tous" : c}
                  <span className={cn("rounded-full px-1.5 text-xs", actif ? "bg-white/20" : "bg-(--cream-2)")}>
                    {nombre}
                  </span>
                </button>
              );
            })}
          </div>
          <SearchInput
            className="xl:w-72 xl:shrink-0" // largeur fixe : la recherche ne rétrécit pas
            placeholder="Titre, gouvernorat, catégorie…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        </div>

        {/* ----- Grille de cartes ----- */}
        {projets.length === 0 ? (
          // Aucun projet du tout : on propose d'en ajouter un
          <EmptyState
            icon="briefcase"
            title="Aucun projet pour le moment"
            description="Ajoutez votre première réalisation : elle apparaîtra sur la page Projets du site une fois publiée."
            action={
              <Button href="/projets/nouveau" variant="sun" icon="plus">
                Ajouter un projet
              </Button>
            }
          />
        ) : resultats.length === 0 ? (
          // Des projets existent, mais aucun ne correspond aux filtres
          <EmptyState icon="briefcase" title="Aucun projet trouvé" description="Essayez une autre catégorie ou recherche." />
        ) : (
          <div className="grid gap-5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {resultats.map((p) => (
              <article
                key={p.id}
                className={cn(
                  "flex flex-col overflow-hidden rounded-2xl border border-(--line) bg-white",
                  p.statut === "brouillon" && "border-dashed", // brouillon : bordure pointillée
                )}
              >
                <div className="relative h-44">
                  <Image src={p.image} alt="" fill sizes="(min-width: 1280px) 25vw, (min-width: 640px) 45vw, 90vw" className="object-cover" />
                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-(--forest)">
                    {p.categorie}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1 text-xs text-(--slate)">
                      <Icon name="map-pin" size={13} />
                      {p.gouvernorat}
                    </p>
                    <StatusBadge statut={PUBLICATION_STATUTS[p.statut]} />
                  </div>
                  <h3 className="font-semibold text-(--ink)">{p.titre}</h3>
                  <p className="mt-0.5 text-lg font-bold text-(--gold-deep)">{formatPuissance(p.puissanceKwc)}</p>
                  <p className="mt-1 line-clamp-2 flex-1 text-sm text-(--slate)">{p.description}</p>

                  {/* Actions */}
                  <div className="mt-4 flex items-center justify-end gap-1.5 border-t border-(--line) pt-3">
                    <IconButton
                      icon={p.statut === "publie" ? "eye-off" : "eye"}
                      label={p.statut === "publie" ? "Repasser en brouillon" : "Publier"}
                      onClick={() => basculerStatut(p)}
                      disabled={idEnCours === p.id}
                    />
                    <Link
                      href={`/projets/${p.id}`}
                      aria-label={`Modifier ${p.titre}`}
                      title="Modifier"
                      className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
                    >
                      <Icon name="edit" size={16} />
                    </Link>
                    <IconButton
                      icon="trash"
                      label="Supprimer"
                      danger
                      onClick={() => setASupprimer(p)}
                      disabled={idEnCours === p.id}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={aSupprimer !== null}
        onClose={() => setASupprimer(null)}
        onConfirm={() => aSupprimer && supprimer(aSupprimer)}
        title="Supprimer ce projet ?"
        message={`« ${aSupprimer?.titre ?? ""} » (${aSupprimer?.gouvernorat ?? ""}) sera retiré de la page Projets du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
