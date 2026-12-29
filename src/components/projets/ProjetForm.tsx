"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import { ajouterProjet, modifierProjet, supprimerProjet } from "@/actions/projets";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, RadioCards, Select, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { type FichierEnvoye, envoyerVersCloudinary } from "@/lib/envoiCloudinary";
import { formatPuissance } from "@/lib/format";
import { GOUVERNORATS } from "@/lib/gouvernorats";
import { type DonneesProjet, verifierProjet } from "@/lib/validationProjet";
import type { CategorieProjet, Projet, PublicationStatut } from "@/types";
import RecadrageImage from "./RecadrageImage";

/*
  Formulaire d'un projet :
  - ajout        (/projets/nouveau) → pas de `projetInitial`
  - modification (/projets/[id])    → `projetInitial` = le projet
  L'aperçu de la carte (à droite) se met à jour pendant la saisie.
*/

const PROJET_VIDE: Projet = {
  id: "",
  titre: "",
  categorie: "", // aucune catégorie choisie : l'admin la choisit (les catégories viennent de la base)
  gouvernorat: "",
  puissanceKwc: 0,
  description: "",
  image: "",
  statut: "brouillon",
};

export default function ProjetForm({
  projetInitial,
  categories,
}: {
  projetInitial?: Projet;
  categories: string[]; // liste « Catégorie » (lue dans la base par la page)
}) {
  const router = useRouter();
  const toast = useToast();
  const estNouveau = !projetInitial;

  const [projet, setProjet] = useState<Projet>(projetInitial ?? PROJET_VIDE);
  const [nouvelleImage, setNouvelleImage] = useState<LocalFile[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false); // true pendant la suppression
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false); // true pendant l'enregistrement
  const [etapeEnvoi, setEtapeEnvoi] = useState<string | null>(null); // texte du bouton pendant l'envoi
  const [recadrer, setRecadrer] = useState(false); // fenêtre de recadrage ouverte ?
  // Photo d'origine (avant tout recadrage) : on recadre toujours à partir d'elle,
  // pour pouvoir revenir en arrière et ne pas perdre en qualité. "" = photo du projet.
  const [photoOriginale, setPhotoOriginale] = useState("");

  // Nouvelle photo déposée (ou retirée) : elle devient la photo d'origine
  function changerPhoto(fichiers: LocalFile[]) {
    if (photoOriginale && photoOriginale !== fichiers[0]?.url) URL.revokeObjectURL(photoOriginale);
    setNouvelleImage(fichiers);
    setPhotoOriginale(fichiers[0]?.url ?? "");
  }

  // Modifie un seul champ (ex. : modifier("gouvernorat", "Sfax"))
  function modifier<K extends keyof Projet>(champ: K, valeur: Projet[K]) {
    setProjet({ ...projet, [champ]: valeur });
  }

  // Image affichée : la nouvelle (si déposée), sinon l'image actuelle
  const image = nouvelleImage[0]?.url ?? projet.image;

  // Suppression (après confirmation), enregistrée dans la base par une Server Action
  async function supprimer() {
    setSuppressionEnCours(true); // grise le bouton pendant la suppression

    let resultat: ResultatAction;
    try {
      resultat = await supprimerProjet(projet.id);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Erreur : on reste sur le formulaire
    if (!resultat.ok) {
      setSuppressionEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : retour à la liste
    toast(`« ${projet.titre} » supprimé`);
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/projets");
  }

  async function enregistrer() {
    // 1. Données à envoyer au serveur (la photo est envoyée à part, sur Cloudinary)
    const donnees: DonneesProjet = {
      titre: projet.titre,
      categorie: projet.categorie,
      gouvernorat: projet.gouvernorat,
      puissanceKwc: projet.puissanceKwc,
      description: projet.description,
      statut: projet.statut,
    };

    // 2. Vérification (mêmes règles que le serveur) + photo obligatoire
    const nouvellesErreurs = verifierProjet(donnees);
    if (!image) nouvellesErreurs.image = "Ajoutez une photo de la réalisation.";
    setErreurs(nouvellesErreurs);

    if (Object.keys(nouvellesErreurs).length > 0) {
      toast("Certains champs obligatoires sont incomplets", "error");
      return;
    }

    setEnregistrementEnCours(true); // grise les boutons (évite un double clic)

    // 3. D'abord, envoyer la nouvelle photo sur Cloudinary (s'il y en a une)
    let photoEnvoyee: FichierEnvoye | undefined;
    if (nouvelleImage.length > 0) {
      try {
        setEtapeEnvoi("Envoi de la photo…");
        // nouvelleImage[0].fichier : la photo déposée, ou la photo recadrée
        photoEnvoyee = await envoyerVersCloudinary(nouvelleImage[0].fichier, "projet");
      } catch (erreur) {
        // Photo trop lourde, format refusé, pas de connexion… : on reste sur le formulaire
        setEtapeEnvoi(null);
        setEnregistrementEnCours(false);
        toast(
          erreur instanceof TypeError // TypeError = le réseau ne répond pas (message en anglais)
            ? "Connexion impossible. Vérifiez votre connexion Internet."
            : erreur instanceof Error
              ? erreur.message
              : "L'envoi de la photo a échoué.",
          "error",
        );
        return;
      }
    }

    // 4. Ensuite, enregistrer le projet (Server Action), avec la nouvelle photo
    setEtapeEnvoi("Enregistrement…");
    let resultat: ResultatAction;
    try {
      if (estNouveau) {
        // Ajout : la photo est obligatoire (vérifiée plus haut, donc déjà envoyée)
        resultat = photoEnvoyee
          ? await ajouterProjet(donnees, photoEnvoyee)
          : { ok: false, erreur: "Ajoutez une photo de la réalisation." };
      } else {
        // Modification : sans nouvelle photo, on garde l'ancienne
        resultat = await modifierProjet(projet.id, donnees, photoEnvoyee);
      }
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Erreur : on reste sur le formulaire (le serveur a déjà retiré la nouvelle photo de Cloudinary)
    if (!resultat.ok) {
      setEtapeEnvoi(null);
      setEnregistrementEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // 5. Succès : retour à la liste
    toast(projet.statut === "publie" ? `« ${projet.titre.trim()} » enregistré et publié` : `« ${projet.titre.trim()} » enregistré en brouillon`);
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/projets");
  }

  return (
    <>
      <PageHeader
        eyebrow="Projets & références"
        title={estNouveau ? "Ajouter un projet" : "Modifier le projet"}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Projets & références", href: "/projets" },
          { label: estNouveau ? "Nouveau projet" : "Modifier" },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Réalisation" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field label="Titre" htmlFor="titre" required error={erreurs.titre} className="md:col-span-2">
                <Input
                  id="titre"
                  value={projet.titre}
                  onChange={(e) => modifier("titre", e.target.value)}
                  placeholder="Ex. : Pompage Solaire Photovoltaïque"
                  invalid={!!erreurs.titre}
                />
              </Field>

              <Field label="Catégorie" required error={erreurs.categorie} className="md:col-span-2">
                {categories.length > 0 ? (
                  <RadioCards
                    name="categorie"
                    value={projet.categorie}
                    onChange={(v) => modifier("categorie", v as CategorieProjet)}
                    options={categories.map((c) => ({ value: c, label: c }))}
                  />
                ) : (
                  // Aucune catégorie dans la base : impossible de choisir, on explique quoi faire
                  <p className="rounded-[10px] border border-dashed border-(--line) px-4 py-3 text-sm text-(--slate)">
                    Aucune catégorie de projet.{" "}
                    <Link href="/projets/categories" className="font-semibold text-(--forest) underline">
                      Créez-en une d&apos;abord
                    </Link>
                    .
                  </p>
                )}
              </Field>

              <Field label="Gouvernorat" htmlFor="gouvernorat" required error={erreurs.gouvernorat}>
                <Select
                  id="gouvernorat"
                  value={projet.gouvernorat}
                  onChange={(e) => modifier("gouvernorat", e.target.value)}
                  placeholder="Choisir un gouvernorat"
                  options={GOUVERNORATS.map((g) => ({ value: g, label: g }))}
                />
              </Field>

              <Field
                label="Puissance installée (kWc)"
                htmlFor="puissance"
                required
                error={erreurs.puissance}
                // Rappel de la conversion affichée sur le site
                hint={projet.puissanceKwc > 0 ? `Affichée sur le site : ${formatPuissance(projet.puissanceKwc)}` : "1 MWc = 1 000 kWc"}
              >
                <NumberInput
                  id="puissance"
                  value={projet.puissanceKwc}
                  onChange={(n) => modifier("puissanceKwc", n)}
                  decimales={1}
                  placeholder="Ex. : 50"
                  className="input-class"
                />
              </Field>

              <Field label="Description" htmlFor="description" error={erreurs.description} className="md:col-span-2">
                <Textarea
                  id="description"
                  rows={3}
                  value={projet.description}
                  onChange={(e) => modifier("description", e.target.value)}
                  placeholder="Ex. : Installation en toiture plate avec revente du surplus."
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Photo" description="Photo de la réalisation, format paysage conseillé" />
            <CardBody>
              <Field label="Photo du projet" required error={erreurs.image}>
                <FileDropzone
                  accept="image/jpeg,image/png,image/webp"
                  value={nouvelleImage}
                  onChange={changerPhoto}
                  label={projet.image ? "Remplacer la photo" : "Déposer une photo"}
                  hint="JPG, PNG ou WebP, 5 Mo maximum"
                />
              </Field>

              {/* Bouton de recadrage : visible dès qu'il y a une photo */}
              {image && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button variant="secondary" icon="image" onClick={() => setRecadrer(true)}>
                    Recadrer la photo
                  </Button>
                  <span className="text-xs text-(--slate)">Ajuste la partie visible sur la carte du site.</span>
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Publication" />
            <CardBody>
              <RadioCards
                name="statut"
                value={projet.statut}
                onChange={(v) => modifier("statut", v as PublicationStatut)}
                options={[
                  { value: "brouillon", label: "Brouillon" },
                  { value: "publie", label: "Publié" },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-2">
              <Button
                variant="sun"
                icon="check"
                className="w-full"
                onClick={enregistrer}
                disabled={enregistrementEnCours || suppressionEnCours}
              >
                {etapeEnvoi ?? (estNouveau ? "Ajouter le projet" : "Enregistrer les modifications")}
              </Button>
              <Button href="/projets" variant="secondary" className="w-full">
                Annuler
              </Button>
              {!estNouveau && (
                <Button
                  variant="ghost"
                  icon="trash"
                  className="w-full"
                  onClick={() => setConfirmerSuppression(true)}
                  disabled={suppressionEnCours || enregistrementEnCours}
                >
                  Supprimer le projet
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Aperçu de la carte de la page /projets */}
          <div className="xl:sticky xl:top-20">
            <p className="section-title mb-3">Aperçu de la carte</p>
            <div className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-md">
              <div className="relative h-48 bg-(--cream-2)">
                {image ? (
                  nouvelleImage.length > 0 ? (
                    // Image déposée (blob:) → <img> ; image du site → next/image
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Image src={image} alt="" fill sizes="(min-width: 1024px) 25vw, 90vw" className="object-cover" />
                  )
                ) : (
                  <div className="flex h-full items-center justify-center text-(--slate)">
                    <Icon name="image" size={36} />
                  </div>
                )}
                {projet.categorie && (
                  <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-bold text-(--forest)">
                    {projet.categorie}
                  </span>
                )}
              </div>
              <div className="p-5">
                <p className="flex items-center gap-1 text-xs text-(--slate)">
                  <Icon name="map-pin" size={13} />
                  {projet.gouvernorat || "Gouvernorat"}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-(--ink)">{projet.titre || "Titre du projet"}</h3>
                <p className="text-lg font-bold text-(--gold-deep)">
                  {projet.puissanceKwc > 0 ? formatPuissance(projet.puissanceKwc) : "— kWc"}
                </p>
                <p className="mt-1 text-sm text-(--slate)">{projet.description || "La description apparaîtra ici."}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fenêtre de recadrage : on part TOUJOURS de la photo d'origine,
          l'image recadrée remplace seulement l'aperçu */}
      {recadrer && (
        <RecadrageImage
          imageUrl={photoOriginale || projet.image}
          onClose={() => setRecadrer(false)}
          onApply={(imageRecadree) => {
            // Libère l'ancien recadrage, mais jamais la photo d'origine
            nouvelleImage.forEach((f) => {
              if (f.url !== photoOriginale) URL.revokeObjectURL(f.url);
            });
            setNouvelleImage([imageRecadree]);
            setRecadrer(false);
            toast("Photo recadrée");
          }}
        />
      )}

      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimer}
        title="Supprimer ce projet ?"
        message={`« ${projet.titre} » sera retiré de la page Projets du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
