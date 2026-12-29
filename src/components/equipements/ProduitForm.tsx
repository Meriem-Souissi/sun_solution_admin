"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { useState } from "react";
import Badge from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Icon from "@/components/ui/Icon";
import Modal, { ConfirmDialog } from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { ajouterProduit, modifierProduit, supprimerProduit, type ResultatAction } from "@/actions/equipements";
import { ETAT_STOCK, etatStock } from "@/lib/stock";
import { envoyerVersCloudinary, type FichierEnvoye } from "@/lib/envoiCloudinary";
import { type DonneesProduit, verifierProduit } from "@/lib/validationProduit";
import { BADGES, CALCULATEUR_LABELS } from "@/mocks/equipements"; // constantes fixes (pas dans la base)
import type { Calculateur, Produit } from "@/types";

/*
  Formulaire d'un produit, utilisé pour :
  - l'ajout       (/equipements/nouveau)  → pas de `produitInitial`
  - la modification (/equipements/[id])   → `produitInitial` = le produit
  Ajout, modification et suppression : enregistrés dans la base (Server Actions).
  Le stock de départ (ajout seulement) crée un mouvement « Stock initial ».
*/

// Valeurs d'un nouveau produit vide
const PRODUIT_VIDE: Produit = {
  id: "",
  nom: "",
  categorie: "",
  marque: "",
  description: "",
  caracteristiques: [""],
  image: "",
  badge: "",
  unitePuissance: "kW",
  modeles: [],
  stock: 0,
  seuilAlerte: 0, // remplacé par `seuilAlerteDefaut` (réglé dans Paramètres, reçu de la page)
  visibilite: "en_ligne",
  ordre: 0, // remplacé par `ordreNouveau` (reçu de la page)
};

// Un modèle dans le formulaire : on lui ajoute une « cle » unique pour React
// (nécessaire pour supprimer une ligne au milieu sans mélanger les champs)
type ModeleForm = {
  cle: number;
  id?: string; // identifiant dans la base (absent pour un modèle ajouté dans ce formulaire)
  nom: string;
  puissance: number;
  stock: number;
  ajoute?: boolean; // true = modèle ajouté dans ce formulaire (pas encore enregistré)
};
let prochaineCle = 1;

export default function ProduitForm({
  produitInitial,
  categories,
  marques,
  unites,
  ordreNouveau = 1,
  seuilAlerteDefaut = 0,
}: {
  produitInitial?: Produit;
  // Listes des menus déroulants, lues dans la base par la page
  categories: string[];
  marques: string[];
  unites: string[];
  ordreNouveau?: number; // ajout seulement : position du nouveau produit (en dernier)
  seuilAlerteDefaut?: number; // ajout seulement : seuil d'alerte proposé (page Paramètres)
}) {
  const router = useRouter();
  const toast = useToast();
  const estNouveau = !produitInitial;

  // Toutes les valeurs du formulaire dans un seul objet
  const [produit, setProduit] = useState<Produit>(
    produitInitial ?? { ...PRODUIT_VIDE, ordre: ordreNouveau, seuilAlerte: seuilAlerteDefaut },
  );
  const [modeles, setModeles] = useState<ModeleForm[]>(
    (produitInitial?.modeles ?? []).map((m) => ({ ...m, cle: prochaineCle++ })),
  );
  const [nouvelleImage, setNouvelleImage] = useState<LocalFile[]>([]);
  const [nouvelleFiche, setNouvelleFiche] = useState<LocalFile[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  const [enregistrementEnCours, setEnregistrementEnCours] = useState(false);
  // Texte du bouton pendant l'enregistrement (« Envoi de l'image… »), null = texte normal
  const [etapeEnvoi, setEtapeEnvoi] = useState<string | null>(null);
  // Modèle qu'on ne peut pas retirer car il a encore du stock (null = aucune fenêtre)
  const [modeleBloque, setModeleBloque] = useState<ModeleForm | null>(null);

  // Modifie un seul champ du produit (ex. : modifier("nom", "JONSOL 600 Wc"))
  function modifier<K extends keyof Produit>(champ: K, valeur: Produit[K]) {
    setProduit({ ...produit, [champ]: valeur });
  }

  /* ---------- Caractéristiques (liste de textes) ---------- */
  function modifierCaracteristique(index: number, texte: string) {
    modifier(
      "caracteristiques",
      produit.caracteristiques.map((c, i) => (i === index ? texte : c)),
    );
  }
  function ajouterCaracteristique() {
    modifier("caracteristiques", [...produit.caracteristiques, ""]);
  }
  function retirerCaracteristique(index: number) {
    modifier(
      "caracteristiques",
      produit.caracteristiques.filter((_, i) => i !== index),
    );
  }

  /* ---------- Modèles (nom + puissance + stock) ---------- */
  function ajouterModele() {
    // Premier modèle d'un produit qui avait un stock unique :
    // ce stock est reporté sur le modèle (sinon il disparaîtrait)
    const stockReporte = modeles.length === 0 ? produit.stock : 0;
    setModeles([
      ...modeles,
      { cle: prochaineCle++, nom: "", puissance: 0, stock: stockReporte, ajoute: true },
    ]);
    if (stockReporte > 0) {
      modifier("stock", 0);
      toast(`Le stock du produit (${stockReporte} pièce${stockReporte > 1 ? "s" : ""}) a été reporté sur ce modèle`);
    }
  }
  function modifierModele(
    cle: number,
    champ: "nom" | "puissance" | "stock",
    valeur: string | number,
  ) {
    setModeles(
      modeles.map((m) => (m.cle === cle ? { ...m, [champ]: valeur } : m)),
    );
  }
  function retirerModele(cle: number) {
    setModeles(modeles.filter((m) => m.cle !== cle));
  }
  // Clic sur la corbeille d'un modèle
  function demanderRetraitModele(m: ModeleForm) {
    // 1. Dernier modèle : son stock revient au produit (rien n'est perdu)
    if (modeles.length === 1) {
      retirerModele(m.cle);
      if (m.stock > 0) {
        modifier("stock", m.stock);
        toast(`Le stock du modèle (${m.stock} pièce${m.stock > 1 ? "s" : ""}) revient au produit`);
      }
      return;
    }
    // 2. Produit existant et modèle avec du stock : retrait bloqué.
    //    Il faut d'abord retirer les pièces depuis la page Stock (pour garder l'historique).
    if (!estNouveau && m.stock > 0) {
      setModeleBloque(m);
      return;
    }
    // 3. Sinon (stock à 0, ou produit en création) : retrait direct
    retirerModele(m.cle);
  }

  /* ---------- Suppression (après confirmation) ---------- */
  async function supprimer() {
    setSuppressionEnCours(true); // grise le bouton pendant la suppression

    let resultat: ResultatAction;
    try {
      resultat = await supprimerProduit(produit.id);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Refus (historique de stock…) ou erreur : on reste sur le formulaire
    if (!resultat.ok) {
      setSuppressionEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : retour à la liste
    toast(`« ${produit.nom} » supprimé`);
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/equipements");
  }

  /* ---------- Enregistrement ---------- */
  async function enregistrer() {
    // 1. Données à envoyer au serveur (sans le stock : il ne change que par la page Stock)
    const donnees: DonneesProduit = {
      nom: produit.nom,
      categorie: produit.categorie,
      marque: produit.marque,
      unitePuissance: produit.unitePuissance,
      description: produit.description,
      caracteristiques: produit.caracteristiques,
      badge: produit.badge,
      calculateur: produit.calculateur,
      seuilAlerte: produit.seuilAlerte,
      visibilite: produit.visibilite,
      ordre: produit.ordre,
      modeles: modeles.map((m) => ({ id: m.id, nom: m.nom, puissance: m.puissance })),
    };

    // 2. Vérification (les MÊMES règles que sur le serveur) + image obligatoire
    const nouvellesErreurs = verifierProduit(donnees);
    if (!produit.image && nouvelleImage.length === 0)
      nouvellesErreurs.image = "Ajoutez une image du produit.";
    setErreurs(nouvellesErreurs);

    if (Object.keys(nouvellesErreurs).length > 0) {
      toast("Certains champs obligatoires sont incomplets", "error");
      return;
    }

    setEnregistrementEnCours(true); // grise le bouton (évite un double clic)

    // 3. D'abord, envoyer la nouvelle image et/ou la nouvelle fiche sur Cloudinary
    let imageEnvoyee: FichierEnvoye | undefined;
    let ficheEnvoyee: FichierEnvoye | undefined;
    try {
      if (nouvelleImage.length > 0) {
        setEtapeEnvoi("Envoi de l'image…");
        imageEnvoyee = await envoyerVersCloudinary(nouvelleImage[0].fichier, "image");
      }
      if (nouvelleFiche.length > 0) {
        setEtapeEnvoi("Envoi de la fiche technique…");
        ficheEnvoyee = await envoyerVersCloudinary(nouvelleFiche[0].fichier, "fiche");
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

    // 4. Ensuite, enregistrer le produit (Server Action).
    //    Les nouveaux fichiers (déjà sur Cloudinary) sont envoyés avec le produit.
    setEtapeEnvoi("Enregistrement…");
    const fichiers = { image: imageEnvoyee, fiche: ficheEnvoyee };
    let resultat: ResultatAction;
    try {
      if (estNouveau) {
        // Ajout : avec le stock de départ (produit sans modèle, ou chaque modèle)
        resultat = await ajouterProduit(
          donnees,
          { produit: produit.stock, modeles: modeles.map((m) => m.stock) },
          fichiers,
        );
      } else {
        // Modification : le stock n'est pas envoyé (il ne change que par la page Stock)
        resultat = await modifierProduit(produit.id, donnees, fichiers);
      }
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }

    // Refus ou erreur : on reste sur le formulaire, rien n'est perdu
    if (!resultat.ok) {
      setEtapeEnvoi(null);
      setEnregistrementEnCours(false);
      toast(resultat.erreur, "error");
      return;
    }

    // Succès : retour à la liste
    toast(estNouveau ? `« ${produit.nom.trim()} » ajouté au catalogue` : "Modifications enregistrées");
    demarrerChargement(); // affiche la barre de progression en haut
    router.push("/equipements");
  }

  // Image affichée : la nouvelle (si déposée), sinon l'image actuelle
  const apercuImage = nouvelleImage[0]?.url ?? produit.image;

  return (
    <>
      <PageHeader
        eyebrow="Équipements"
        title={
          estNouveau ? "Ajouter un produit" : produit.nom || "Produit sans nom"
        }
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Équipements", href: "/equipements" },
          { label: estNouveau ? "Nouveau produit" : "Modifier" },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          {/* --- Informations générales --- */}
          <Card>
            <CardHeader title="Informations" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field
                label="Nom du produit"
                htmlFor="nom"
                required
                error={erreurs.nom}
                className="md:col-span-2"
              >
                <Input
                  id="nom"
                  value={produit.nom}
                  onChange={(e) => modifier("nom", e.target.value)}
                  placeholder="Ex. : JONSOL 550 W"
                  invalid={!!erreurs.nom}
                />
              </Field>

              <Field
                label="Catégorie"
                htmlFor="categorie"
                required
                error={erreurs.categorie}
              >
                <Select
                  id="categorie"
                  value={produit.categorie}
                  onChange={(e) => modifier("categorie", e.target.value)}
                  placeholder="Choisir une catégorie"
                  options={categories.map((c) => ({ value: c, label: c }))}
                />
              </Field>

              <Field
                label="Marque"
                htmlFor="marque"
                required
                error={erreurs.marque}
              >
                <Select
                  id="marque"
                  value={produit.marque}
                  onChange={(e) => modifier("marque", e.target.value)}
                  placeholder="Choisir une marque"
                  options={marques.map((m) => ({ value: m, label: m }))}
                />
              </Field>

              <Field
                label="Description courte"
                htmlFor="description"
                className="md:col-span-2"
              >
                <Textarea
                  id="description"
                  rows={4}
                  value={produit.description}
                  onChange={(e) => modifier("description", e.target.value)}
                  placeholder="Présentation du produit affichée sur la carte du site"
                />
              </Field>

              <Field
                label="Badge"
                htmlFor="badge"
                hint="Petite étiquette sur la carte du site (facultatif)"
              >
                <Input
                  id="badge"
                  list="badges-suggestions"
                  value={produit.badge ?? ""}
                  onChange={(e) => modifier("badge", e.target.value)}
                  placeholder="Ex. : Top Vente"
                />
                {/* Suggestions : badges déjà utilisés sur le site */}
                <datalist id="badges-suggestions">
                  {BADGES.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>
            </CardBody>
          </Card>

          {/* --- Caractéristiques --- */}
          <Card>
            <CardHeader
              title="Caractéristiques"
              description="Points forts affichés en liste sur la carte du produit"
            />
            <CardBody className="space-y-3">
              {produit.caracteristiques.map((texte, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Icon
                    name="check"
                    size={16}
                    className="shrink-0 text-(--gold)"
                  />
                  <Input
                    aria-label={`Caractéristique ${index + 1}`}
                    value={texte}
                    onChange={(e) =>
                      modifierCaracteristique(index, e.target.value)
                    }
                    placeholder="Ex. : Technologie MPPT"
                  />
                  <IconButton
                    icon="trash"
                    label="Retirer"
                    danger
                    onClick={() => retirerCaracteristique(index)}
                  />
                </div>
              ))}
              <Button
                variant="secondary"
                size="sm"
                icon="plus"
                onClick={ajouterCaracteristique}
              >
                Ajouter une caractéristique
              </Button>
            </CardBody>
          </Card>

          {/* --- Modèles, puissances et stock --- */}
          <Card>
            <CardHeader
              title="Modèles, puissances et stock"
              description="Les modèles servent au calculateur du site. Le stock reste interne à l'admin."
              // Lien vers la page Stock, filtrée sur ce produit (seulement pour un produit qui existe déjà)
              actions={
                produitInitial && (
                  <Button href={`/stock?produit=${produitInitial.id}`} variant="ghost" size="sm" iconRight="chevron-right">
                    Voir le stock et l&apos;historique
                  </Button>
                )
              }
            />
            <CardBody className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Unité de puissance" htmlFor="unite">
                  <Select
                    id="unite"
                    value={produit.unitePuissance}
                    onChange={(e) => modifier("unitePuissance", e.target.value)}
                    // Liste gérée dans la page « Catégories, marques & unités »
                    options={unites.map((u) => ({ value: u, label: u }))}
                  />
                </Field>
                <Field
                  label="Seuil d'alerte stock"
                  htmlFor="seuil"
                  hint="« Stock faible » quand il reste ce nombre de pièces ou moins"
                >
                  <NumberInput
                    id="seuil"
                    value={produit.seuilAlerte}
                    onChange={(n) => modifier("seuilAlerte", n)}
                    className="input-class"
                  />
                </Field>
              </div>

              {modeles.length === 0 ? (
                // Produit sans modèle : un seul stock pour tout le produit
                <div className="rounded-xl bg-(--cream) p-4">
                  <p className="mb-3 text-sm text-(--slate)">
                    Aucun modèle : ce produit n&apos;a pas de déclinaisons de
                    puissance, il a donc un stock unique.
                  </p>
                  <Field
                    label={estNouveau ? "Stock initial (pièces)" : "Stock du produit (pièces)"}
                    htmlFor="stock-produit"
                    className="max-w-56"
                  >
                    <div className="flex items-center gap-3">
                      {/* Modifiable seulement à la création (voir la note plus bas) */}
                      <NumberInput
                        id="stock-produit"
                        value={produit.stock}
                        onChange={(n) => modifier("stock", n)}
                        disabled={!estNouveau}
                        className="input-class disabled:bg-(--cream-2) disabled:text-(--slate)"
                      />
                      <PastilleStock
                        quantite={produit.stock}
                        seuil={produit.seuilAlerte}
                      />
                    </div>
                  </Field>
                </div>
              ) : (
                <div className="space-y-2">
                  {/* Titres des colonnes (cachés sur mobile) */}
                  <div className="hidden gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-(--slate) sm:flex">
                    <span className="flex-1">Modèle</span>
                    <span className="w-32">Puissance</span>
                    <span className="w-48">Stock (pièces)</span>
                    <span className="w-8.5" />
                  </div>

                  {modeles.map((m) => (
                    <div key={m.cle} className="border-b border-(--line) pb-2 sm:border-0 sm:pb-0">
                      <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                        <div className="w-full sm:w-auto sm:flex-1">
                          <Input
                            aria-label="Nom du modèle"
                            value={m.nom}
                            onChange={(e) =>
                              modifierModele(m.cle, "nom", e.target.value)
                            }
                            placeholder="Nom du modèle"
                          />
                        </div>
                        <div className="flex w-32 shrink-0 items-center gap-1.5">
                          <NumberInput
                            aria-label="Puissance"
                            value={m.puissance}
                            onChange={(n) =>
                              modifierModele(m.cle, "puissance", n)
                            }
                            decimales={1}
                            className="input-class"
                          />
                          <span className="text-sm text-(--slate)">
                            {produit.unitePuissance}
                          </span>
                        </div>
                        <div className="flex w-48 shrink-0 items-center gap-2">
                          <NumberInput
                            aria-label="Stock"
                            value={m.stock}
                            onChange={(n) => modifierModele(m.cle, "stock", n)}
                            disabled={!estNouveau} // modifiable seulement à la création
                            className="input-class w-20 disabled:bg-(--cream-2) disabled:text-(--slate)"
                          />
                          <PastilleStock
                            quantite={m.stock}
                            seuil={produit.seuilAlerte}
                          />
                        </div>
                        <IconButton
                          icon="trash"
                          label="Retirer le modèle"
                          danger
                          onClick={() => demanderRetraitModele(m)}
                        />
                      </div>
                      {/* Nouveau modèle d'un produit existant : on explique pourquoi le stock est bloqué à 0 */}
                      {!estNouveau && m.ajoute && m.stock === 0 && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-(--slate)">
                          <Icon name="info" size={13} className="mt-0.5 shrink-0" />
                          Stock à 0 : ajoutez les pièces avec une réception fournisseur (page Stock) après
                          l&apos;enregistrement.
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Produit existant : le stock change uniquement depuis la page Stock,
                  pour que chaque changement laisse un mouvement dans l'historique */}
              {!estNouveau && (
                <p className="flex items-start gap-1.5 text-xs text-(--slate)">
                  <Icon name="info" size={13} className="mt-0.5 shrink-0" />
                  Le stock se modifie depuis la page Stock (réception fournisseur ou correction
                  d&apos;inventaire), pour garder l&apos;historique des mouvements.
                </p>
              )}

              {/* Erreur sur les modèles (nom vide, puissance 0, doublon) */}
              {erreurs.modeles && (
                <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-(--terracotta)">
                  <Icon name="alert" size={13} />
                  {erreurs.modeles}
                </p>
              )}

              <Button
                variant="secondary"
                size="sm"
                icon="plus"
                onClick={ajouterModele}
              >
                Ajouter un modèle
              </Button>
            </CardBody>
          </Card>

          {/* --- Image et fiche technique --- */}
          <Card>
            <CardHeader title="Image et fiche technique" />
            <CardBody className="grid gap-6 md:grid-cols-2">
              <Field label="Image du produit" required error={erreurs.image}>
                {apercuImage && (
                  <div className="relative mb-3 aspect-4/3 overflow-hidden rounded-xl border border-(--line) bg-white">
                    {/* Image locale (blob:) après dépôt → <img> ; image du site → next/image */}
                    {nouvelleImage.length > 0 ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={apercuImage}
                        alt=""
                        className="h-full w-full object-contain p-2"
                      />
                    ) : (
                      <Image
                        src={apercuImage}
                        alt=""
                        fill
                        sizes="(min-width: 768px) 30vw, 90vw"
                        className="object-contain p-2"
                      />
                    )}
                  </div>
                )}
                <FileDropzone
                  accept="image/jpeg,image/png,image/webp" // mêmes formats que ceux acceptés par Cloudinary (src/lib/cloudinary.ts)
                  value={nouvelleImage}
                  onChange={setNouvelleImage}
                  label={
                    produit.image ? "Remplacer l'image" : "Déposer une image"
                  }
                  hint="JPG, PNG ou WebP, 5 Mo maximum, format paysage conseillé"
                />
              </Field>

              <Field label="Fiche technique (PDF)">
                {produit.ficheTechnique && nouvelleFiche.length === 0 && (
                  <a
                    href={produit.ficheTechnique}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mb-3 flex items-center gap-3 rounded-xl border border-(--line) p-3 text-sm transition-colors hover:border-(--forest)"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--danger-bg) text-(--terracotta)">
                      <Icon name="file" size={18} />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {/* Nom du fichier = dernière partie du chemin */}
                      {produit.ficheTechnique.split("/").pop()}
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
                  value={nouvelleFiche}
                  onChange={setNouvelleFiche}
                  label={
                    produit.ficheTechnique
                      ? "Remplacer la fiche"
                      : "Déposer la fiche PDF"
                  }
                  hint="PDF, 10 Mo maximum"
                />
              </Field>
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Publication" />
            <CardBody className="space-y-5">
              <Switch
                checked={produit.visibilite === "en_ligne"}
                onChange={(enLigne) =>
                  modifier("visibilite", enLigne ? "en_ligne" : "masque")
                }
                label={
                  produit.visibilite === "en_ligne"
                    ? "Visible sur le site"
                    : "Masqué sur le site"
                }
              />

              <Field
                label="Ordre d'affichage"
                htmlFor="ordre"
                hint="1 = premier produit de la page Équipements"
              >
                <NumberInput
                  id="ordre"
                  value={produit.ordre}
                  onChange={(n) => modifier("ordre", n)}
                  className="input-class"
                />
              </Field>

              <Field
                label="Calculateur associé"
                htmlFor="calculateur"
                hint="Ajoute un bouton vers ce calculateur sur la carte du produit"
              >
                <Select
                  id="calculateur"
                  value={produit.calculateur ?? ""}
                  onChange={(e) =>
                    modifier(
                      "calculateur",
                      (e.target.value || undefined) as Calculateur | undefined,
                    )
                  }
                  placeholder="Aucun calculateur"
                  options={(
                    Object.keys(CALCULATEUR_LABELS) as Calculateur[]
                  ).map((c) => ({
                    value: c,
                    label: CALCULATEUR_LABELS[c],
                  }))}
                />
              </Field>
            </CardBody>
          </Card>

          {/* Boutons d'action (restent visibles en haut de l'écran sur grand écran) */}
          <Card className="xl:sticky xl:top-20">
            <CardBody className="space-y-2">
              <Button
                variant="sun"
                icon="check"
                className="w-full"
                onClick={enregistrer}
                disabled={enregistrementEnCours}
              >
                {/* Pendant l'envoi : « Envoi de l'image… », puis « Enregistrement… » */}
                {etapeEnvoi ??
                  (estNouveau ? "Ajouter le produit" : "Enregistrer les modifications")}
              </Button>
              <Button
                href="/equipements"
                variant="secondary"
                className="w-full"
              >
                Annuler
              </Button>
              {!estNouveau && (
                <Button
                  variant="ghost"
                  icon="trash"
                  className="w-full"
                  onClick={() => setConfirmerSuppression(true)}
                  disabled={suppressionEnCours}
                >
                  Supprimer le produit
                </Button>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimer}
        title="Supprimer ce produit ?"
        message={`« ${produit.nom} » sera retiré du catalogue et de la page Équipements du site.`}
        confirmLabel="Supprimer"
        danger
      />

      {/* Retrait bloqué : le modèle a encore du stock */}
      <Modal
        open={modeleBloque !== null}
        onClose={() => setModeleBloque(null)}
        title="Retrait impossible"
        footer={
          <Button variant="primary" onClick={() => setModeleBloque(null)}>
            Compris
          </Button>
        }
      >
        {modeleBloque && (
          <p className="text-sm text-(--ink)">
            « {modeleBloque.nom || "Modèle sans nom"} » a encore {modeleBloque.stock} pièce
            {modeleBloque.stock > 1 ? "s" : ""} en stock. Retirez d&apos;abord ces pièces avec une{" "}
            <strong>correction d&apos;inventaire</strong> sur la page Stock, puis revenez retirer le modèle.
          </p>
        )}
      </Modal>
    </>
  );
}

// Petite pastille d'état du stock à côté d'une quantité
function PastilleStock({
  quantite,
  seuil,
}: {
  quantite: number;
  seuil: number;
}) {
  const etat = ETAT_STOCK[etatStock(quantite, seuil)];
  return (
    <Badge tone={etat.tone} dot>
      {etat.label}
    </Badge>
  );
}
