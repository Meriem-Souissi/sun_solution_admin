"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import {
  ajouterNouveaute,
  modifierNouveaute,
  supprimerNouveaute,
} from "@/actions/nouveautes";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, RadioCards, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import {
  type FichierEnvoye,
  envoyerVersCloudinary,
} from "@/lib/envoiCloudinary";
import type { LienSuggere } from "@/lib/liensSite";
import {
  DESCRIPTION_MAX,
  type DonneesNouveaute,
  verifierNouveaute,
} from "@/lib/validationNouveaute";
import type { Nouveaute, PublicationStatut } from "@/types";

/*
  Formulaire d'une nouveauté :
  - ajout        (/nouveautes/nouveau) → pas de `nouveauteInitiale`
  - modification (/nouveautes/[id])    → `nouveauteInitiale` = la nouveauté
  L'aperçu de la carte (à droite) se met à jour pendant la saisie.
  Enregistrement : 1. vérification → 2. image (et document) envoyés sur Cloudinary → 3. Server Action.
  Le bouton de la carte ouvre au choix : un lien saisi (page du site, adresse https://)
  ou un document PDF déposé ici (son adresse Cloudinary devient alors le lien).
*/

// Ce qu'ouvre le bouton de la carte
type TypeLien = "lien" | "document";

const NOUVEAUTE_VIDE: Nouveaute = {
  id: "",
  badge: "",
  titre: "",
  description: "",
  image: "",
  boutonTexte: "",
  lien: "",
  datePublication: "", // remplacée par la date du jour (calculée par la page, à l'heure de Tunis)
  statut: "brouillon",
  ordre: 0, // non utilisé : à l'ajout, c'est le serveur qui la place en fin de carrousel
};

export default function NouveauteForm({
  nouveauteInitiale,
  badges,
  liens,
  dateDuJour = "",
}: {
  nouveauteInitiale?: Nouveaute;
  dateDuJour?: string; // ajout seulement : date proposée par défaut (« AAAA-MM-JJ »)
  badges: string[]; // badges déjà utilisés (suggestions, lus dans la base)
  liens: LienSuggere[]; // pages du site + fiches techniques des produits (suggestions)
}) {
  const router = useRouter();
  const toast = useToast();
  const estNouvelle = !nouveauteInitiale;

  // Adresse du document PDF déjà joint (modification seulement), sinon ""
  const documentActuel = nouveauteInitiale?.documentJoint
    ? nouveauteInitiale.lien
    : "";

  const [nouveaute, setNouveaute] = useState<Nouveaute>(
    nouveauteInitiale
      ? // Le champ « Lien » reste vide si le bouton ouvre un document (son adresse est gardée dans documentActuel)
        {
          ...nouveauteInitiale,
          lien: documentActuel ? "" : nouveauteInitiale.lien,
        }
      : { ...NOUVEAUTE_VIDE, datePublication: dateDuJour },
  );
  const [nouvelleImage, setNouvelleImage] = useState<LocalFile[]>([]);
  const [typeLien, setTypeLien] = useState<TypeLien>(
    documentActuel ? "document" : "lien",
  );
  const [nouveauDocument, setNouveauDocument] = useState<LocalFile[]>([]); // document PDF déposé (pas encore envoyé)
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false); // true pendant la suppression
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false); // true pendant l'enregistrement
  const [etapeEnvoi, setEtapeEnvoi] = useState<string | null>(null); // texte du bouton pendant l'envoi

  // Modifie un seul champ (ex. : modifier("titre", "…"))
  function modifier<K extends keyof Nouveaute>(champ: K, valeur: Nouveaute[K]) {
    setNouveaute({ ...nouveaute, [champ]: valeur });
  }

  // Image affichée : la nouvelle (si déposée), sinon l'image actuelle
  const image = nouvelleImage[0]?.url ?? nouveaute.image;

  // Suppression (après confirmation), enregistrée dans la base par une Server Action
  async function supprimer() {
    setSuppressionEnCours(true); // grise le bouton pendant la suppression

    let resultat: ResultatAction;
    try {
      resultat = await supprimerNouveaute(nouveaute.id);
    } catch {
      resultat = {
        ok: false,
        erreur: "Le serveur ne répond pas. Vérifiez votre connexion.",
      };
    }

    // Erreur : on reste sur le formulaire
    if (!resultat.ok) {
      setSuppressionEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : retour à la liste
    toast(`« ${nouveaute.titre} » supprimée`);
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/nouveautes");
  }

  async function enregistrer() {
    // 1. Données à envoyer au serveur (l'image et le document sont envoyés à part, sur Cloudinary ;
    //    l'ordre n'est pas envoyé)
    const avecDocument = typeLien === "document";
    const donnees: DonneesNouveaute = {
      badge: nouveaute.badge,
      titre: nouveaute.titre,
      description: nouveaute.description,
      boutonTexte: nouveaute.boutonTexte,
      // Mode « document » : on renvoie l'adresse du document actuel (gardé s'il n'est pas remplacé).
      // Un NOUVEAU document remplacera ce lien côté serveur, par son adresse Cloudinary.
      lien: avecDocument ? documentActuel : nouveaute.lien,
      datePublication: nouveaute.datePublication,
      statut: nouveaute.statut,
    };

    // 2. Vérification (mêmes règles que le serveur) + image obligatoire
    const nouvellesErreurs = verifierNouveaute(
      avecDocument ? { ...donnees, lien: "" } : donnees,
      avecDocument,
    );
    if (!image)
      nouvellesErreurs.image =
        "Ajoutez une image : c'est l'élément principal de la carte.";
    if (avecDocument) {
      delete nouvellesErreurs.lien; // pas de lien à saisir : c'est le document qui sert de lien
      if (nouveauDocument.length === 0 && !documentActuel)
        nouvellesErreurs.document = "Déposez le document PDF.";
    }
    setErreurs(nouvellesErreurs);

    if (Object.keys(nouvellesErreurs).length > 0) {
      toast("Certains champs sont incomplets ou invalides", "error");
      return;
    }

    setEnregistrementEnCours(true); // grise les boutons (évite un double clic)

    // 3. D'abord, envoyer la nouvelle image et/ou le nouveau document sur Cloudinary
    let imageEnvoyee: FichierEnvoye | undefined;
    let documentEnvoye: FichierEnvoye | undefined;
    try {
      if (nouvelleImage.length > 0) {
        setEtapeEnvoi("Envoi de l'image…");
        imageEnvoyee = await envoyerVersCloudinary(
          nouvelleImage[0].fichier,
          "nouveaute",
        );
      }
      // Le document n'est envoyé que si le bouton ouvre bien un document
      if (avecDocument && nouveauDocument.length > 0) {
        setEtapeEnvoi("Envoi du document…");
        documentEnvoye = await envoyerVersCloudinary(
          nouveauDocument[0].fichier,
          "documentNouveaute",
        );
      }
    } catch (erreur) {
      // Fichier trop lourd, format refusé, pas de connexion… : on reste sur le formulaire
      setEtapeEnvoi(null);
      setEnregistrementEnCours(false);
      toast(
        erreur instanceof TypeError // TypeError = le réseau ne répond pas (message en anglais)
          ? "Connexion impossible. Vérifiez votre connexion Internet."
          : erreur instanceof Error
            ? erreur.message
            : "L'envoi du fichier a échoué.",
        "error",
      );
      return;
    }

    // 4. Ensuite, enregistrer la nouveauté (Server Action), avec les nouveaux fichiers
    setEtapeEnvoi("Enregistrement…");
    let resultat: ResultatAction;
    try {
      if (estNouvelle) {
        // Ajout : l'image est obligatoire (vérifiée plus haut, donc déjà envoyée)
        resultat = imageEnvoyee
          ? await ajouterNouveaute(donnees, imageEnvoyee, documentEnvoye)
          : {
              ok: false,
              erreur:
                "Ajoutez une image : c'est l'élément principal de la carte.",
            };
      } else {
        // Modification : sans nouveau fichier, on garde l'image (et le document) actuels
        resultat = await modifierNouveaute(
          nouveaute.id,
          donnees,
          imageEnvoyee,
          documentEnvoye,
        );
      }
    } catch {
      resultat = {
        ok: false,
        erreur: "Le serveur ne répond pas. Vérifiez votre connexion.",
      };
    }

    // Erreur : on reste sur le formulaire (le serveur a déjà retiré les nouveaux fichiers de Cloudinary)
    if (!resultat.ok) {
      setEtapeEnvoi(null);
      setEnregistrementEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // 5. Succès : retour à la liste
    toast(
      nouveaute.statut === "publie"
        ? `« ${nouveaute.titre.trim()} » enregistrée et publiée`
        : `« ${nouveaute.titre.trim()} » enregistrée en brouillon`,
    );
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/nouveautes");
  }

  return (
    <>
      <PageHeader
        eyebrow="Nouveautés"
        title={estNouvelle ? "Ajouter une nouveauté" : "Modifier la nouveauté"}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Nouveautés", href: "/nouveautes" },
          { label: estNouvelle ? "Nouvelle" : "Modifier" },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Contenu de la carte" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field
                label="Badge"
                htmlFor="badge"
                hint="Petite étiquette en haut de la carte"
                error={erreurs.badge}
              >
                <Input
                  id="badge"
                  list="badges-nouveautes"
                  value={nouveaute.badge}
                  onChange={(e) => modifier("badge", e.target.value)}
                  placeholder="Ex. : Nouveauté Produit"
                  invalid={!!erreurs.badge}
                />
                <datalist id="badges-nouveautes">
                  {badges.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>

              <Field
                label="Titre"
                htmlFor="titre"
                required
                error={erreurs.titre}
                className="md:col-span-2"
              >
                <Input
                  id="titre"
                  value={nouveaute.titre}
                  onChange={(e) => modifier("titre", e.target.value)}
                  placeholder="Ex. : Stockez votre propre énergie avec la batterie LUNA2000"
                  invalid={!!erreurs.titre}
                />
              </Field>

              <Field
                label="Description"
                htmlFor="description"
                hint={`${nouveaute.description.length} / 200 caractères conseillés (${DESCRIPTION_MAX} maximum)`}
                error={erreurs.description}
                className="md:col-span-2"
              >
                <Textarea
                  id="description"
                  rows={3}
                  value={nouveaute.description}
                  onChange={(e) => modifier("description", e.target.value)}
                  placeholder="Deux phrases maximum pour donner envie de cliquer"
                  invalid={!!erreurs.description}
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Image"
              description="Format paysage conseillé (ex. 1200 × 800 px)"
            />
            <CardBody>
              <Field label="Image de la carte" required error={erreurs.image}>
                <FileDropzone
                  accept="image/jpeg,image/png,image/webp"
                  value={nouvelleImage}
                  onChange={setNouvelleImage}
                  label={
                    nouveaute.image ? "Remplacer l'image" : "Déposer une image"
                  }
                  hint="JPG, PNG ou WebP, 5 Mo maximum"
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Bouton"
              description="Où mène la carte quand le visiteur clique"
            />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field
                label="Texte du bouton"
                htmlFor="bouton"
                error={erreurs.boutonTexte}
              >
                <Input
                  id="bouton"
                  value={nouveaute.boutonTexte}
                  onChange={(e) => modifier("boutonTexte", e.target.value)}
                  placeholder="Ex. : Voir la fiche technique"
                  invalid={!!erreurs.boutonTexte}
                />
              </Field>

              {/* Deux possibilités : saisir un lien, ou joindre un document PDF */}
              <Field label="Le bouton ouvre">
                <RadioCards
                  name="type-lien"
                  value={typeLien}
                  onChange={(v) => setTypeLien(v as TypeLien)}
                  options={[
                    { value: "lien", label: "Un lien" },
                    { value: "document", label: "Un document PDF" },
                  ]}
                />
              </Field>

              {typeLien === "lien" ? (
                <Field
                  label="Lien"
                  htmlFor="lien"
                  error={erreurs.lien}
                  hint="Une page du site (ex. : /devis) ou une adresse https://…."
                  className="md:col-span-2"
                >
                  <Input
                    id="lien"
                    list="liens-suggeres"
                    value={nouveaute.lien}
                    onChange={(e) => modifier("lien", e.target.value)}
                    placeholder="Ex. : /devis"
                    invalid={!!erreurs.lien}
                  />
                  {/* Suggestions : pages du site et fiches techniques des produits */}
                  <datalist id="liens-suggeres">
                    {liens.map((l) => (
                      <option key={l.valeur} value={l.valeur}>
                        {l.label}
                      </option>
                    ))}
                  </datalist>
                </Field>
              ) : (
                <Field
                  label="Document PDF"
                  required
                  error={erreurs.document}
                  className="md:col-span-2"
                >
                  {/* Document déjà joint (modification), tant qu'aucun nouveau n'est déposé */}
                  {documentActuel && nouveauDocument.length === 0 && (
                    <a
                      href={documentActuel}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mb-3 flex items-center gap-3 rounded-xl border border-(--line) p-3 text-sm transition-colors hover:border-(--forest)"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--danger-bg) text-(--terracotta)">
                        <Icon name="file" size={18} />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">
                        Document actuel (ouvrir)
                      </span>
                      <Icon
                        name="external-link"
                        size={15}
                        className="text-(--slate)"
                      />
                    </a>
                  )}
                  <FileDropzone
                    accept="application/pdf"
                    value={nouveauDocument}
                    onChange={setNouveauDocument}
                    label={
                      documentActuel
                        ? "Remplacer le document"
                        : "Déposer le document PDF"
                    }
                    hint="PDF, 10 Mo maximum. Le visiteur l'ouvrira en cliquant sur le bouton."
                  />
                </Field>
              )}
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Publication" />
            <CardBody className="space-y-5">
              <Field label="Statut">
                <RadioCards
                  name="statut"
                  value={nouveaute.statut}
                  onChange={(v) => modifier("statut", v as PublicationStatut)}
                  options={[
                    { value: "brouillon", label: "Brouillon" },
                    { value: "publie", label: "Publiée" },
                  ]}
                />
              </Field>
              <Field
                label="Date de publication"
                htmlFor="date"
                error={erreurs.datePublication}
              >
                <Input
                  id="date"
                  type="date"
                  value={nouveaute.datePublication}
                  onChange={(e) => modifier("datePublication", e.target.value)}
                  invalid={!!erreurs.datePublication}
                />
              </Field>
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
                {etapeEnvoi ??
                  (estNouvelle
                    ? "Ajouter la nouveauté"
                    : "Enregistrer les modifications")}
              </Button>
              <Button href="/nouveautes" variant="secondary" className="w-full">
                Annuler
              </Button>
              {!estNouvelle && (
                <Button
                  variant="ghost"
                  icon="trash"
                  className="w-full"
                  onClick={() => setConfirmerSuppression(true)}
                  disabled={suppressionEnCours || enregistrementEnCours}
                >
                  Supprimer la nouveauté
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Aperçu de la carte telle qu'elle apparaîtra dans le carrousel */}
          <div className="xl:sticky xl:top-20">
            <p className="section-title mb-3">Aperçu de la carte</p>
            <ApercuCarte
              nouveaute={nouveaute}
              image={image}
              imageLocale={nouvelleImage.length > 0}
            />
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimer}
        title="Supprimer cette nouveauté ?"
        message={`« ${nouveaute.titre} » sera retirée de la section « À la Une » du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}

/* Carte « À la Une » : image, badge, titre, description, bouton (style du site). */
function ApercuCarte({
  nouveaute,
  image,
  imageLocale,
}: {
  nouveaute: Nouveaute;
  image: string;
  imageLocale: boolean; // true = image déposée (blob:), affichée avec <img>
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-(--line) bg-white shadow-md">
      <div className="relative h-56 bg-(--cream-2)">
        {image ? (
          imageLocale ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={image} alt="" className="h-full w-full object-cover" />
          ) : (
            <Image
              src={image}
              alt=""
              fill
              sizes="(min-width: 1024px) 25vw, 90vw"
              className="object-cover"
            />
          )
        ) : (
          <div className="flex h-full items-center justify-center text-(--slate)">
            <Icon name="image" size={36} />
          </div>
        )}
        {nouveaute.badge && (
          <span className="absolute left-4 top-4 rounded-full bg-(--sage) px-3 py-1.5 text-[11.5px] font-bold leading-none text-(--gold-deep)">
            {nouveaute.badge}
          </span>
        )}
      </div>

      <div className="p-5">
        <h3 className="mb-2 text-lg font-semibold leading-snug text-(--ink)">
          {nouveaute.titre || "Titre de la nouveauté"}
        </h3>
        <p className="text-sm leading-relaxed text-(--slate)">
          {nouveaute.description || "La description apparaîtra ici."}
        </p>
        {nouveaute.boutonTexte && (
          <p className="mt-4 flex items-center gap-1.5 text-sm font-bold text-(--forest)">
            {nouveaute.boutonTexte}
            <Icon name="chevron-right" size={15} />
          </p>
        )}
      </div>
    </div>
  );
}
