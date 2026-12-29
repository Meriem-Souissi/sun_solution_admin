"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import { supprimerNouveaute } from "@/actions/nouveautes";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, RadioCards, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import type { LienSuggere } from "@/lib/liensSite";
import type { Nouveaute, PublicationStatut } from "@/types";

/*
  Formulaire d'une nouveauté :
  - ajout        (/nouveautes/nouveau) → pas de `nouveauteInitiale`
  - modification (/nouveautes/[id])    → `nouveauteInitiale` = la nouveauté
  L'aperçu de la carte (à droite) se met à jour pendant la saisie.
*/

const NOUVEAUTE_VIDE: Nouveaute = {
  id: "",
  badge: "",
  titre: "",
  description: "",
  image: "",
  boutonTexte: "",
  lien: "",
  datePublication: "2026-11-29", // date du jour (fictive)
  statut: "brouillon",
  ordre: 0, // provisoire : à l'ajout, le serveur la placera en fin de carrousel (étape N4)
};

export default function NouveauteForm({
  nouveauteInitiale,
  badges,
  liens,
}: {
  nouveauteInitiale?: Nouveaute;
  badges: string[]; // badges déjà utilisés (suggestions, lus dans la base)
  liens: LienSuggere[]; // pages du site + fiches techniques des produits (suggestions)
}) {
  const router = useRouter();
  const toast = useToast();
  const estNouvelle = !nouveauteInitiale;

  const [nouveaute, setNouveaute] = useState<Nouveaute>(nouveauteInitiale ?? NOUVEAUTE_VIDE);
  const [nouvelleImage, setNouvelleImage] = useState<LocalFile[]>([]);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [suppressionEnCours, setSuppressionEnCours] = useState(false); // true pendant la suppression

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
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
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

  function enregistrer() {
    const nouvellesErreurs: Record<string, string> = {};
    if (!nouveaute.titre.trim()) nouvellesErreurs.titre = "Le titre est obligatoire.";
    if (!image) nouvellesErreurs.image = "Ajoutez une image : c'est l'élément principal de la carte.";
    if (nouveaute.boutonTexte.trim() && !nouveaute.lien.trim()) {
      nouvellesErreurs.lien = "Indiquez où mène le bouton.";
    }
    setErreurs(nouvellesErreurs);

    if (Object.keys(nouvellesErreurs).length > 0) {
      toast("Certains champs sont incomplets", "error");
      return;
    }

    // Plus tard : envoi au back-end. Pour l'instant : simulation.
    const message =
      nouveaute.statut === "publie" ? "Nouveauté enregistrée et publiée (démo)" : "Brouillon enregistré (démo)";
    toast(message);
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
              <Field label="Badge" htmlFor="badge" hint="Petite étiquette en haut de la carte">
                <Input
                  id="badge"
                  list="badges-nouveautes"
                  value={nouveaute.badge}
                  onChange={(e) => modifier("badge", e.target.value)}
                  placeholder="Ex. : Nouveauté Produit"
                />
                <datalist id="badges-nouveautes">
                  {badges.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </Field>

              <Field label="Titre" htmlFor="titre" required error={erreurs.titre} className="md:col-span-2">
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
                hint={`${nouveaute.description.length} / 200 caractères conseillés`}
                className="md:col-span-2"
              >
                <Textarea
                  id="description"
                  rows={3}
                  value={nouveaute.description}
                  onChange={(e) => modifier("description", e.target.value)}
                  placeholder="Deux phrases maximum pour donner envie de cliquer"
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Image" description="Format paysage conseillé (ex. 1200 × 800 px)" />
            <CardBody>
              <Field label="Image de la carte" required error={erreurs.image}>
                <FileDropzone
                  accept="image/*"
                  value={nouvelleImage}
                  onChange={setNouvelleImage}
                  label={nouveaute.image ? "Remplacer l'image" : "Déposer une image"}
                  hint="JPG ou PNG"
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Bouton" description="Où mène la carte quand le visiteur clique" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field label="Texte du bouton" htmlFor="bouton">
                <Input
                  id="bouton"
                  value={nouveaute.boutonTexte}
                  onChange={(e) => modifier("boutonTexte", e.target.value)}
                  placeholder="Ex. : Voir la fiche technique"
                />
              </Field>

              <Field
                label="Lien"
                htmlFor="lien"
                error={erreurs.lien}
                hint="Page du site ou fiche technique (choisissez dans la liste ou saisissez une adresse)"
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
              <Field label="Date de publication" htmlFor="date">
                <Input
                  id="date"
                  type="date"
                  value={nouveaute.datePublication}
                  onChange={(e) => modifier("datePublication", e.target.value)}
                />
              </Field>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-2">
              <Button variant="sun" icon="check" className="w-full" onClick={enregistrer}>
                {estNouvelle ? "Ajouter la nouveauté" : "Enregistrer les modifications"}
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
                  disabled={suppressionEnCours}
                >
                  Supprimer la nouveauté
                </Button>
              )}
            </CardBody>
          </Card>

          {/* Aperçu de la carte telle qu'elle apparaîtra dans le carrousel */}
          <div className="xl:sticky xl:top-20">
            <p className="section-title mb-3">Aperçu de la carte</p>
            <ApercuCarte nouveaute={nouveaute} image={image} imageLocale={nouvelleImage.length > 0} />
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
            <Image src={image} alt="" fill sizes="(min-width: 1024px) 25vw, 90vw" className="object-cover" />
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
