"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import { changerStatutNouveaute, reordonnerNouveautes, supprimerNouveaute } from "@/actions/nouveautes";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { NOUVEAUTE_STATUTS } from "@/lib/statuts";
import type { Nouveaute } from "@/types";

/*
  Liste des nouveautés « À la Une » dans l'ordre du carrousel du site.
  - Glisser-déposer une ligne (poignée ⋮⋮) pour changer l'ordre.
  - Flèches ↑ / ↓ : même chose au clic (utile sur téléphone).
  L'ordre est enregistré dans la base : à la fin du glisser, ou à chaque clic sur une flèche.
  L'écran bouge tout de suite (mise à jour « optimiste ») ; en cas d'erreur, il revient à l'ordre d'avant.
*/

// Déplace l'élément de la position `depart` vers la position `arrivee`, puis renumérote 1, 2, 3…
// Fonction « pure » : elle renvoie une NOUVELLE liste, sans toucher à celle reçue.
function deplacerDansListe(liste: Nouveaute[], depart: number, arrivee: number) {
  const copie = [...liste];
  const [element] = copie.splice(depart, 1); // on le retire…
  copie.splice(arrivee, 0, element); // …et on le réinsère à sa nouvelle place
  return copie.map((n, i) => ({ ...n, ordre: i + 1 }));
}

// Deux listes sont-elles dans le même ordre ? (on compare les id, position par position)
function memeOrdre(a: Nouveaute[], b: Nouveaute[]) {
  return a.length === b.length && a.every((n, i) => n.id === b[i].id);
}

export default function NouveautesList({ nouveautesInitiales }: { nouveautesInitiales: Nouveaute[] }) {
  const toast = useToast();
  // La liste est gardée triée par ordre d'affichage
  const [liste, setListe] = useState([...nouveautesInitiales].sort((a, b) => a.ordre - b.ordre));
  const [idGlisse, setIdGlisse] = useState<string | null>(null); // ligne en cours de déplacement
  const [aSupprimer, setASupprimer] = useState<Nouveaute | null>(null);
  // Nouveauté en cours d'enregistrement : ses boutons sont désactivés (pas de double clic)
  const [idEnCours, setIdEnCours] = useState<string | null>(null);
  // Copie de la liste au début du glisser (pour savoir si l'ordre a changé, et revenir en arrière)
  const [listeAvantGlisser, setListeAvantGlisser] = useState<Nouveaute[] | null>(null);
  const [ordreEnCours, setOrdreEnCours] = useState(false); // true pendant l'enregistrement de l'ordre

  // Pendant un enregistrement, on ne peut pas réordonner (les envois ne doivent pas se croiser)
  const reorganisationBloquee = ordreEnCours || idEnCours !== null;

  const nbPubliees = liste.filter((n) => n.statut === "publie").length;

  /* ---------- Réorganisation ---------- */

  // Envoie le nouvel ordre au serveur. `avant` = la liste à remettre si l'enregistrement échoue.
  async function enregistrerOrdre(nouvelle: Nouveaute[], avant: Nouveaute[]) {
    setOrdreEnCours(true); // bloque le glisser et les flèches pendant l'envoi

    let resultat: ResultatAction;
    try {
      resultat = await reordonnerNouveautes(nouvelle.map((n) => n.id)); // la liste COMPLÈTE des id
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setOrdreEnCours(false);

    // Échec : retour à l'ordre d'avant
    if (!resultat.ok) {
      setListe(avant);
      toast(resultat.erreur, "error");
      return;
    }
    toast("Ordre du carrousel enregistré");
  }

  // Flèches ↑ / ↓ : l'écran bouge, puis on enregistre tout de suite
  function deplacerEtEnregistrer(depart: number, arrivee: number) {
    if (arrivee < 0 || arrivee >= liste.length) return;
    const nouvelle = deplacerDansListe(liste, depart, arrivee);
    setListe(nouvelle);
    enregistrerOrdre(nouvelle, liste);
  }

  // Début du glisser : on garde une copie de l'ordre de départ
  function debutGlisser(id: string) {
    setIdGlisse(id);
    setListeAvantGlisser(liste);
  }

  // Pendant le glisser : quand on survole une autre ligne, on y déplace l'élément (écran seulement)
  function survolerLigne(indexCible: number) {
    if (idGlisse === null) return;
    const indexGlisse = liste.findIndex((n) => n.id === idGlisse);
    if (indexGlisse !== indexCible) setListe(deplacerDansListe(liste, indexGlisse, indexCible));
  }

  // Fin du glisser : on enregistre UNE seule fois, et seulement si l'ordre a changé
  function finGlisser() {
    const avant = listeAvantGlisser;
    setIdGlisse(null);
    setListeAvantGlisser(null);
    if (!avant || memeOrdre(avant, liste)) return; // relâchée à la même place : rien à envoyer
    enregistrerOrdre(liste, avant);
  }

  /* ---------- Autres actions ---------- */

  // Publier / repasser en brouillon, enregistré dans la base par une Server Action
  async function basculerStatut(nouveaute: Nouveaute) {
    const nouveauStatut = nouveaute.statut === "publie" ? "brouillon" : "publie";
    setIdEnCours(nouveaute.id); // désactive les boutons de cette ligne pendant l'envoi

    let resultat: ResultatAction;
    try {
      resultat = await changerStatutNouveaute(nouveaute.id, nouveauStatut); // on envoie le statut VOULU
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
    setListe((actuelle) => actuelle.map((n) => (n.id === nouveaute.id ? { ...n, statut: nouveauStatut } : n)));
    toast(nouveauStatut === "publie" ? `« ${nouveaute.titre} » est publiée sur le site` : `« ${nouveaute.titre} » est repassée en brouillon`);
  }

  // Suppression (après confirmation), enregistrée dans la base par une Server Action
  async function supprimer(nouveaute: Nouveaute) {
    setIdEnCours(nouveaute.id);

    let resultat: ResultatAction;
    try {
      resultat = await supprimerNouveaute(nouveaute.id);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    setIdEnCours(null);

    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }

    // Même renumérotation que le serveur (1, 2, 3… sans trou) : l'écran et la base restent identiques
    setListe((actuelle) => actuelle.filter((n) => n.id !== nouveaute.id).map((n, i) => ({ ...n, ordre: i + 1 })));
    toast(`« ${nouveaute.titre} » supprimée`);
  }

  return (
    <>
      <PageHeader
        eyebrow="Contenu du site"
        title="Nouveautés"
        description={`Section « À la Une chez Sun Solution » de la page d'accueil — ${nbPubliees} publiée${nbPubliees > 1 ? "s" : ""} sur ${liste.length}.`}
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Nouveautés" }]}
        actions={
          <Button href="/nouveautes/nouveau" variant="sun" icon="plus">
            Ajouter une nouveauté
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <p className="flex items-center gap-2 border-b border-(--line) bg-(--cream) px-5 py-3 text-[13px] text-(--slate)">
          <Icon name="info" size={15} className="shrink-0" />
          Glissez une ligne par sa poignée (ou utilisez les flèches) pour changer l&apos;ordre du carrousel. Seules les
          nouveautés publiées apparaissent sur le site.
        </p>

        {liste.length === 0 ? (
          <EmptyState
            icon="megaphone"
            title="Aucune nouveauté"
            description="La section « À la Une » de la page d'accueil est vide."
            action={
              <Button href="/nouveautes/nouveau" variant="sun" icon="plus">
                Ajouter une nouveauté
              </Button>
            }
          />
        ) : (
          <ul>
            {liste.map((n, index) => (
              <li
                key={n.id}
                // Glisser-déposer natif du navigateur (HTML5)
                draggable={!reorganisationBloquee}
                onDragStart={() => debutGlisser(n.id)}
                onDragOver={(e) => {
                  e.preventDefault(); // autorise le dépôt sur cette ligne
                  survolerLigne(index);
                }}
                onDragEnd={finGlisser}
                className={cn(
                  "flex flex-wrap items-center gap-3 border-b border-(--line) px-3 py-3 last:border-b-0 sm:flex-nowrap sm:px-5",
                  idGlisse === n.id ? "bg-(--warning-bg) opacity-70" : "bg-white", // ligne en cours de déplacement
                )}
              >
                {/* Poignée de déplacement */}
                <span className="hidden cursor-grab text-(--slate) active:cursor-grabbing sm:block" title="Glisser pour déplacer">
                  <Icon name="grip" size={18} />
                </span>

                {/* Position dans le carrousel */}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-(--sage) text-xs font-bold text-(--forest)">
                  {n.ordre}
                </span>

                <Image
                  src={n.image}
                  alt=""
                  width={96}
                  height={64}
                  className="hidden h-16 w-24 shrink-0 rounded-lg object-cover sm:block"
                />

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    {/* Pas de pastille vide quand la nouveauté n'a pas de badge */}
                    {n.badge && <Badge tone="gold">{n.badge}</Badge>}
                    <StatusBadge statut={NOUVEAUTE_STATUTS[n.statut]} />
                  </div>
                  <Link href={`/nouveautes/${n.id}`} className="line-clamp-1 text-sm font-semibold text-(--ink) hover:text-(--forest)">
                    {n.titre}
                  </Link>
                  <p className="text-xs text-(--slate)">Publication : {formatDate(n.datePublication)}</p>
                </div>

                {/* Actions (sur leur propre ligne sur mobile) */}
                <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
                  {/* Grisés aux extrémités : la 1re ne peut pas monter, la dernière ne peut pas descendre */}
                  <IconButton
                    icon="chevron-up"
                    label="Monter"
                    disabled={index === 0 || reorganisationBloquee}
                    onClick={() => deplacerEtEnregistrer(index, index - 1)}
                  />
                  <IconButton
                    icon="chevron-down"
                    label="Descendre"
                    disabled={index === liste.length - 1 || reorganisationBloquee}
                    onClick={() => deplacerEtEnregistrer(index, index + 1)}
                  />
                  <IconButton
                    icon={n.statut === "publie" ? "eye-off" : "eye"}
                    label={n.statut === "publie" ? "Repasser en brouillon" : "Publier"}
                    onClick={() => basculerStatut(n)}
                    disabled={idEnCours === n.id || ordreEnCours}
                  />
                  <Link
                    href={`/nouveautes/${n.id}`}
                    aria-label={`Modifier ${n.titre}`}
                    title="Modifier"
                    className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
                  >
                    <Icon name="edit" size={16} />
                  </Link>
                  <IconButton
                    icon="trash"
                    label="Supprimer"
                    danger
                    onClick={() => setASupprimer(n)}
                    disabled={idEnCours === n.id || ordreEnCours}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={aSupprimer !== null}
        onClose={() => setASupprimer(null)}
        onConfirm={() => aSupprimer && supprimer(aSupprimer)}
        title="Supprimer cette nouveauté ?"
        message={`« ${aSupprimer?.titre ?? ""} » sera retirée de la section « À la Une » du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
