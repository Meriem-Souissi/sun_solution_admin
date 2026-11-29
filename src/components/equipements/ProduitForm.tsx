"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { BADGES, CALCULATEUR_LABELS, CATEGORIES, MARQUES, produits } from "@/mocks/equipements";
import type { Calculateur, Produit } from "@/types";

/*
  Formulaire d'un produit, utilisé pour :
  - l'ajout       (/equipements/nouveau)  → pas de `produitInitial`
  - la modification (/equipements/[id])   → `produitInitial` = le produit
  « Enregistrer » est simulé : notification puis retour à la liste.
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
  visibilite: "en_ligne",
  ordre: produits.length + 1, // ajouté en dernière position
};

// Un modèle dans le formulaire : on lui ajoute une « cle » unique pour React
// (nécessaire pour supprimer une ligne au milieu sans mélanger les champs)
type ModeleForm = { cle: number; nom: string; puissance: number };
let prochaineCle = 1;

export default function ProduitForm({ produitInitial }: { produitInitial?: Produit }) {
  const router = useRouter();
  const toast = useToast();
  const estNouveau = !produitInitial;

  // Toutes les valeurs du formulaire dans un seul objet
  const [produit, setProduit] = useState<Produit>(produitInitial ?? PRODUIT_VIDE);
  const [modeles, setModeles] = useState<ModeleForm[]>(
    (produitInitial?.modeles ?? []).map((m) => ({ ...m, cle: prochaineCle++ })),
  );
  const [nouvelleImage, setNouvelleImage] = useState<LocalFile[]>([]);
  const [nouvelleFiche, setNouvelleFiche] = useState<LocalFile[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);

  // Modifie un seul champ du produit (ex. : modifier("nom", "JONSOL 600 W"))
  function modifier<K extends keyof Produit>(champ: K, valeur: Produit[K]) {
    setProduit({ ...produit, [champ]: valeur });
  }

  /* ---------- Caractéristiques (liste de textes) ---------- */
  function modifierCaracteristique(index: number, texte: string) {
    modifier("caracteristiques", produit.caracteristiques.map((c, i) => (i === index ? texte : c)));
  }
  function ajouterCaracteristique() {
    modifier("caracteristiques", [...produit.caracteristiques, ""]);
  }
  function retirerCaracteristique(index: number) {
    modifier("caracteristiques", produit.caracteristiques.filter((_, i) => i !== index));
  }

  /* ---------- Modèles (nom + puissance) ---------- */
  function ajouterModele() {
    setModeles([...modeles, { cle: prochaineCle++, nom: "", puissance: 0 }]);
  }
  function modifierModele(cle: number, champ: "nom" | "puissance", valeur: string | number) {
    setModeles(modeles.map((m) => (m.cle === cle ? { ...m, [champ]: valeur } : m)));
  }
  function retirerModele(cle: number) {
    setModeles(modeles.filter((m) => m.cle !== cle));
  }

  /* ---------- Enregistrement ---------- */
  function enregistrer() {
    // Vérification des champs obligatoires
    const nouvellesErreurs: Record<string, string> = {};
    if (!produit.nom.trim()) nouvellesErreurs.nom = "Le nom du produit est obligatoire.";
    if (!produit.categorie) nouvellesErreurs.categorie = "Choisissez une catégorie.";
    if (!produit.marque) nouvellesErreurs.marque = "Choisissez une marque.";
    if (!produit.image && nouvelleImage.length === 0) nouvellesErreurs.image = "Ajoutez une image du produit.";
    setErreurs(nouvellesErreurs);

    if (Object.keys(nouvellesErreurs).length > 0) {
      toast("Certains champs obligatoires sont incomplets", "error");
      return;
    }

    // Ici, plus tard : envoi au back-end. Pour l'instant : simulation.
    toast(estNouveau ? `« ${produit.nom} » ajouté au catalogue (démo)` : "Modifications enregistrées (démo)");
    router.push("/equipements");
  }

  // Image affichée : la nouvelle (si déposée), sinon l'image actuelle
  const apercuImage = nouvelleImage[0]?.url ?? produit.image;

  return (
    <>
      <PageHeader
        eyebrow="Équipements"
        title={estNouveau ? "Ajouter un produit" : produit.nom || "Produit sans nom"}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Équipements", href: "/equipements" },
          { label: estNouveau ? "Nouveau produit" : "Modifier" },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {/* --- Informations générales --- */}
          <Card>
            <CardHeader title="Informations" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field label="Nom du produit" htmlFor="nom" required error={erreurs.nom} className="md:col-span-2">
                <Input
                  id="nom"
                  value={produit.nom}
                  onChange={(e) => modifier("nom", e.target.value)}
                  placeholder="Ex. : JONSOL 550 W (Demi-cellules)"
                  invalid={!!erreurs.nom}
                />
              </Field>

              <Field label="Catégorie" htmlFor="categorie" required error={erreurs.categorie}>
                <Select
                  id="categorie"
                  value={produit.categorie}
                  onChange={(e) => modifier("categorie", e.target.value)}
                  placeholder="Choisir une catégorie"
                  options={CATEGORIES.map((c) => ({ value: c, label: c }))}
                />
              </Field>

              <Field label="Marque" htmlFor="marque" required error={erreurs.marque}>
                <Select
                  id="marque"
                  value={produit.marque}
                  onChange={(e) => modifier("marque", e.target.value)}
                  placeholder="Choisir une marque"
                  options={MARQUES.map((m) => ({ value: m, label: m }))}
                />
              </Field>

              <Field label="Description courte" htmlFor="description" className="md:col-span-2">
                <Textarea
                  id="description"
                  rows={4}
                  value={produit.description}
                  onChange={(e) => modifier("description", e.target.value)}
                  placeholder="Présentation du produit affichée sur la carte du site"
                />
              </Field>

              <Field label="Badge" htmlFor="badge" hint="Petite étiquette sur la carte du site (facultatif)">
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
            <CardHeader title="Caractéristiques" description="Points forts affichés en liste sur la carte du produit" />
            <CardBody className="space-y-3">
              {produit.caracteristiques.map((texte, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Icon name="check" size={16} className="shrink-0 text-(--gold)" />
                  <Input
                    aria-label={`Caractéristique ${index + 1}`}
                    value={texte}
                    onChange={(e) => modifierCaracteristique(index, e.target.value)}
                    placeholder="Ex. : Technologie MPPT"
                  />
                  <IconButton icon="trash" label="Retirer" danger onClick={() => retirerCaracteristique(index)} />
                </div>
              ))}
              <Button variant="secondary" size="sm" icon="plus" onClick={ajouterCaracteristique}>
                Ajouter une caractéristique
              </Button>
            </CardBody>
          </Card>

          {/* --- Modèles et puissances --- */}
          <Card>
            <CardHeader
              title="Modèles et puissances"
              description="Utilisés par le calculateur du site pour proposer le bon modèle"
            />
            <CardBody className="space-y-4">
              <Field label="Unité de puissance" htmlFor="unite" className="max-w-48">
                <Select
                  id="unite"
                  value={produit.unitePuissance}
                  onChange={(e) => modifier("unitePuissance", e.target.value as Produit["unitePuissance"])}
                  options={[
                    { value: "W", label: "W (watts)" },
                    { value: "kW", label: "kW (kilowatts)" },
                    { value: "HP", label: "HP (chevaux)" },
                  ]}
                />
              </Field>

              {modeles.length === 0 ? (
                <p className="text-sm text-(--slate)">Aucun modèle. Ce produit n&apos;a pas de déclinaisons de puissance.</p>
              ) : (
                <div className="space-y-2">
                  {modeles.map((m) => (
                    <div key={m.cle} className="flex items-center gap-2">
                      <Input
                        aria-label="Nom du modèle"
                        value={m.nom}
                        onChange={(e) => modifierModele(m.cle, "nom", e.target.value)}
                        placeholder="Nom du modèle"
                      />
                      <div className="flex w-36 shrink-0 items-center gap-1.5">
                        <NumberInput
                          aria-label="Puissance"
                          value={m.puissance}
                          onChange={(n) => modifierModele(m.cle, "puissance", n)}
                          decimales={1}
                          className="input-class"
                        />
                        <span className="text-sm text-(--slate)">{produit.unitePuissance}</span>
                      </div>
                      <IconButton icon="trash" label="Retirer le modèle" danger onClick={() => retirerModele(m.cle)} />
                    </div>
                  ))}
                </div>
              )}

              <Button variant="secondary" size="sm" icon="plus" onClick={ajouterModele}>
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
                      <img src={apercuImage} alt="" className="h-full w-full object-contain p-2" />
                    ) : (
                      <Image src={apercuImage} alt="" fill sizes="(min-width: 768px) 30vw, 90vw" className="object-contain p-2" />
                    )}
                  </div>
                )}
                <FileDropzone
                  accept="image/*"
                  value={nouvelleImage}
                  onChange={setNouvelleImage}
                  label={produit.image ? "Remplacer l'image" : "Déposer une image"}
                  hint="JPG ou PNG, format paysage conseillé"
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
                    <Icon name="external-link" size={15} className="text-(--slate)" />
                  </a>
                )}
                <FileDropzone
                  accept="application/pdf"
                  value={nouvelleFiche}
                  onChange={setNouvelleFiche}
                  label={produit.ficheTechnique ? "Remplacer la fiche" : "Déposer la fiche PDF"}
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
                onChange={(enLigne) => modifier("visibilite", enLigne ? "en_ligne" : "masque")}
                label={produit.visibilite === "en_ligne" ? "Visible sur le site" : "Masqué sur le site"}
              />

              <Field label="Ordre d'affichage" htmlFor="ordre" hint="1 = premier produit de la page Équipements">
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
                  onChange={(e) => modifier("calculateur", (e.target.value || undefined) as Calculateur | undefined)}
                  placeholder="Aucun calculateur"
                  options={(Object.keys(CALCULATEUR_LABELS) as Calculateur[]).map((c) => ({
                    value: c,
                    label: CALCULATEUR_LABELS[c],
                  }))}
                />
              </Field>
            </CardBody>
          </Card>

          {/* Boutons d'action (restent visibles en haut de l'écran sur grand écran) */}
          <Card className="lg:sticky lg:top-20">
            <CardBody className="space-y-2">
              <Button variant="sun" icon="check" className="w-full" onClick={enregistrer}>
                {estNouveau ? "Ajouter le produit" : "Enregistrer les modifications"}
              </Button>
              <Button href="/equipements" variant="secondary" className="w-full">
                Annuler
              </Button>
              {!estNouveau && (
                <Button variant="ghost" icon="trash" className="w-full" onClick={() => setConfirmerSuppression(true)}>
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
        onConfirm={() => {
          toast(`« ${produit.nom} » supprimé (démo)`);
          router.push("/equipements");
        }}
        title="Supprimer ce produit ?"
        message={`« ${produit.nom} » sera retiré du catalogue et de la page Équipements du site.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}
