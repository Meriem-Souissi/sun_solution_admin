"use client";

import Image from "next/image";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import {
  enregistrerChiffres,
  enregistrerCoordonnees,
  enregistrerDevisStock,
  enregistrerNotifications,
} from "@/actions/parametres";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, Switch, Textarea } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import NumberInput from "@/components/ui/NumberInput";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { formatPuissance } from "@/lib/format";
import { EMAIL_REGEX } from "@/lib/validation";
import {
  DESTINATAIRES_MAX,
  MAPS_REGEX,
  verifierChiffres,
  verifierCoordonnees,
  verifierDevisStock,
  verifierNotifications,
} from "@/lib/validationParametres";
import type { Parametres as ParametresType } from "@/types";

/*
  Page Paramètres : 4 sections indépendantes, chacune avec son bouton « Enregistrer ».
  Chaque section a son propre état (useState) et sa propre Server Action :
  enregistrer une section n'écrit QUE ses colonnes dans la base.
  Les valeurs de départ et les chiffres automatiques sont lus dans la base par la page.
  Les règles de vérification sont dans src/lib/validationParametres.ts (partagées avec le serveur).
*/

// Les 4 sections de la page
type Section = "coordonnees" | "chiffres" | "notifications" | "devis";

export default function Parametres({
  parametres,
  chiffresAuto,
}: {
  parametres: ParametresType; // valeurs enregistrées dans la base
  chiffresAuto: { installations: number; puissanceKwc: number }; // calculés depuis les projets PUBLIÉS
}) {
  const toast = useToast();

  // Un état par section
  const [entreprise, setEntreprise] = useState(parametres.entreprise);
  const [chiffres, setChiffres] = useState(parametres.chiffres);
  const [notifs, setNotifs] = useState(parametres.notifications);
  const [devis, setDevis] = useState(parametres.devis);

  // Erreurs affichées sous les champs, rangées par section
  const [erreurs, setErreurs] = useState<Partial<Record<Section, Record<string, string>>>>({});
  const [sectionEnCours, setSectionEnCours] = useState<Section | null>(null); // section en cours d'enregistrement
  const [nouvelEmail, setNouvelEmail] = useState("");
  const [erreurEmail, setErreurEmail] = useState("");

  // Raccourcis : les erreurs de chaque section (objet vide s'il n'y en a pas)
  const erreursEntreprise = erreurs.coordonnees ?? {};
  const erreursChiffres = erreurs.chiffres ?? {};
  const erreursNotifs = erreurs.notifications ?? {};
  const erreursDevis = erreurs.devis ?? {};

  /**
   * Enregistre UNE section, toujours de la même façon :
   * 1. vérification (mêmes règles que le serveur) → erreurs sous les champs ;
   * 2. Server Action de la section (bouton grisé pendant l'envoi) ;
   * 3. toast vert, ou toast rouge (les champs gardent ce qui a été saisi).
   */
  async function enregistrer<T>(
    section: Section,
    donnees: T,
    verifier: (d: T) => Record<string, string>,
    action: (d: T) => Promise<ResultatAction>,
    messageSucces: string,
  ) {
    // 1. Vérification
    const erreursSection = verifier(donnees);
    setErreurs((actuelles) => ({ ...actuelles, [section]: erreursSection }));
    if (Object.keys(erreursSection).length > 0) {
      toast("Certains champs sont incorrects", "error");
      return;
    }

    // 2. Enregistrement dans la base
    setSectionEnCours(section);
    let resultat: ResultatAction;
    try {
      resultat = await action(donnees);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setSectionEnCours(null);

    // 3. Résultat
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }
    toast(messageSucces);
  }

  /* ---------- b) Chiffres de l'accueil ---------- */
  // En calcul automatique, on affiche les valeurs issues des projets
  const installations = chiffres.calculAuto ? chiffresAuto.installations : chiffres.installations;
  const puissanceKwc = chiffres.calculAuto ? chiffresAuto.puissanceKwc : chiffres.puissanceKwc;

  function basculerCalculAuto(actif: boolean) {
    // En passant en saisie manuelle, on part des valeurs calculées
    setChiffres({ ...chiffres, calculAuto: actif, ...chiffresAuto });
  }

  /* ---------- c) Notifications ---------- */
  function ajouterDestinataire() {
    const email = nouvelEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) return setErreurEmail("Adresse e-mail invalide.");
    if (notifs.destinataires.includes(email)) return setErreurEmail("Cette adresse est déjà dans la liste.");
    if (notifs.destinataires.length >= DESTINATAIRES_MAX) {
      return setErreurEmail(`${DESTINATAIRES_MAX} adresses au maximum.`);
    }

    setNotifs({ ...notifs, destinataires: [...notifs.destinataires, email] });
    setNouvelEmail("");
    setErreurEmail("");
  }

  function retirerDestinataire(email: string) {
    setNotifs({ ...notifs, destinataires: notifs.destinataires.filter((e) => e !== email) });
  }


  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Paramètres"
        description="Informations du site et valeurs par défaut de l'espace admin."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Paramètres" }]}
      />

      <div className="space-y-6">
        {/* ===== a) Coordonnées de l'entreprise ===== */}
        <Card>
          <CardHeader
            title="Coordonnées de l'entreprise"
            description="Affichées dans la section Contact, le pied de page du site et sur les devis."
          />
          <CardBody className="grid gap-5 md:grid-cols-2">
            <Field label="E-mail de contact" htmlFor="email" required error={erreursEntreprise.email}>
              <Input
                id="email"
                type="email"
                value={entreprise.email}
                onChange={(e) => setEntreprise({ ...entreprise, email: e.target.value })}
                invalid={!!erreursEntreprise.email}
              />
            </Field>
            <Field label="Téléphone" htmlFor="telephone" required error={erreursEntreprise.telephone}>
              <Input
                id="telephone"
                type="tel"
                value={entreprise.telephone}
                onChange={(e) => setEntreprise({ ...entreprise, telephone: e.target.value })}
                invalid={!!erreursEntreprise.telephone}
              />
            </Field>
            <Field label="Adresse" htmlFor="adresse" required error={erreursEntreprise.adresse} className="md:col-span-2">
              <Input
                id="adresse"
                value={entreprise.adresse}
                onChange={(e) => setEntreprise({ ...entreprise, adresse: e.target.value })}
                invalid={!!erreursEntreprise.adresse}
              />
            </Field>
            <Field
              label="Lien Google Maps"
              htmlFor="maps"
              hint="Lien du bouton « Voir sur la carte »."
              error={erreursEntreprise.lienMaps}
              className="md:col-span-2"
            >
              <div className="flex gap-2">
                <Input
                  id="maps"
                  type="url"
                  value={entreprise.lienMaps}
                  onChange={(e) => setEntreprise({ ...entreprise, lienMaps: e.target.value })}
                  invalid={!!erreursEntreprise.lienMaps}
                />
                {/* « Tester » seulement si le lien est valide (sinon il mènerait à une page d'erreur) */}
                {MAPS_REGEX.test(entreprise.lienMaps.trim()) && (
                  <Button href={entreprise.lienMaps} externe variant="secondary" icon="external-link" className="shrink-0">
                    Tester
                  </Button>
                )}
              </div>
            </Field>
            <Field label="Slogan" htmlFor="slogan" error={erreursEntreprise.slogan} className="md:col-span-2">
              <Input
                id="slogan"
                value={entreprise.slogan}
                onChange={(e) => setEntreprise({ ...entreprise, slogan: e.target.value })}
                invalid={!!erreursEntreprise.slogan}
              />
            </Field>
            <div className="flex justify-end md:col-span-2">
              <Button
                variant="sun"
                icon="check"
                disabled={sectionEnCours === "coordonnees"}
                onClick={() =>
                  enregistrer("coordonnees", entreprise, verifierCoordonnees, enregistrerCoordonnees, "Coordonnées enregistrées")
                }
              >
                {sectionEnCours === "coordonnees" ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </CardBody>
        </Card>

        {/* ===== b) Chiffres de la page d'accueil ===== */}
        <Card>
          <CardHeader
            title="Chiffres de la page d'accueil"
            description="Affichés en haut de la page d'accueil et dans le bandeau photo."
          />
          <CardBody className="space-y-5">
            <div className="rounded-xl bg-(--sage) p-4">
              <Switch
                checked={chiffres.calculAuto}
                onChange={basculerCalculAuto}
                label="Calcul automatique à partir des projets publiés"
              />
              <p className="mt-1.5 text-xs text-(--slate)">
                {chiffres.calculAuto
                  ? "Installations et puissance se mettent à jour quand vous publiez un projet."
                  : "Saisie manuelle : utile pour compter des installations absentes de la page Projets."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-5 xl:grid-cols-5">
              <Field
                label="Installations réalisées"
                htmlFor="installations"
                hint={chiffres.calculAuto ? "Calculé" : undefined}
                error={erreursChiffres.installations}
              >
                {/* key : recrée le champ quand on change de mode, pour afficher la bonne valeur */}
                <NumberInput
                  key={`inst-${chiffres.calculAuto}`}
                  id="installations"
                  value={installations}
                  onChange={(n) => setChiffres({ ...chiffres, installations: n })}
                  disabled={chiffres.calculAuto}
                  className="input-class disabled:bg-(--cream-2) disabled:text-(--slate)"
                />
              </Field>
              <Field
                label="Puissance cumulée (kWc)"
                htmlFor="puissance"
                hint={chiffres.calculAuto ? "Calculé" : `Affichée : ${formatPuissance(puissanceKwc)}`}
                error={erreursChiffres.puissanceKwc}
              >
                <NumberInput
                  key={`puis-${chiffres.calculAuto}`}
                  id="puissance"
                  value={puissanceKwc}
                  onChange={(n) => setChiffres({ ...chiffres, puissanceKwc: n })}
                  decimales={1}
                  disabled={chiffres.calculAuto}
                  className="input-class disabled:bg-(--cream-2) disabled:text-(--slate)"
                />
              </Field>
              <Field label="Années d'expérience" htmlFor="experience" error={erreursChiffres.anneesExperience}>
                <NumberInput
                  id="experience"
                  value={chiffres.anneesExperience}
                  onChange={(n) => setChiffres({ ...chiffres, anneesExperience: n })}
                  className="input-class"
                />
              </Field>
              <Field label="Garantie modules (ans)" htmlFor="garantie" error={erreursChiffres.garantiePanneaux}>
                <NumberInput
                  id="garantie"
                  value={chiffres.garantiePanneaux}
                  onChange={(n) => setChiffres({ ...chiffres, garantiePanneaux: n })}
                  className="input-class"
                />
              </Field>
              <Field label="Clients satisfaits (%)" htmlFor="satisfaits" error={erreursChiffres.clientsSatisfaits}>
                <NumberInput
                  id="satisfaits"
                  value={chiffres.clientsSatisfaits}
                  onChange={(n) => setChiffres({ ...chiffres, clientsSatisfaits: n })}
                  max={100} // un pourcentage ne dépasse pas 100
                  className="input-class"
                />
              </Field>
            </div>

            {/* Aperçu du bandeau photo du site */}
            <div>
              <p className="section-title mb-3">Aperçu du bandeau</p>
              <div className="relative overflow-hidden rounded-2xl">
                <Image src="/images/Band.jpg" alt="" fill sizes="(min-width: 1024px) 70vw, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-(--forest-deep)/75" />
                <div className="relative grid grid-cols-2 gap-6 px-6 py-8 text-center text-white md:grid-cols-4">
                  {[
                    { valeur: `+${installations}`, texte: "installations réalisées" },
                    { valeur: formatPuissance(puissanceKwc), texte: "puissance cumulée" },
                    { valeur: `${chiffres.anneesExperience} ans`, texte: "d'expérience terrain" },
                    { valeur: `${chiffres.clientsSatisfaits}%`, texte: "clients satisfaits" },
                  ].map((c) => (
                    <div key={c.texte}>
                      <p className="text-2xl font-bold text-(--gold) sm:text-3xl">{c.valeur}</p>
                      <p className="mt-1 text-xs text-white/85">{c.texte}</p>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs text-(--slate)">
                Le haut de page affiche aussi la garantie modules : {chiffres.garantiePanneaux} ans.
              </p>
            </div>

            <div className="flex justify-end">
              <Button
                variant="sun"
                icon="check"
                disabled={sectionEnCours === "chiffres"}
                onClick={() =>
                  enregistrer("chiffres", chiffres, verifierChiffres, enregistrerChiffres, "Chiffres de l'accueil enregistrés")
                }
              >
                {sectionEnCours === "chiffres" ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </CardBody>
        </Card>

        <div className="grid gap-6 xl:grid-cols-2">
          {/* ===== c) Notifications ===== */}
          <Card>
            <CardHeader title="Notifications par e-mail" description="Qui est prévenu à chaque nouvelle demande." />
            <CardBody className="space-y-5">
              <div>
                <p className="mb-2 text-xs font-semibold text-(--ink)">Adresses destinataires</p>
                <ul className="space-y-2">
                  {notifs.destinataires.map((email) => (
                    <li
                      key={email}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-(--line) bg-(--cream) px-3 py-2 text-sm"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Icon name="mail" size={15} className="shrink-0 text-(--slate)" />
                        <span className="truncate">{email}</span>
                      </span>
                      <IconButton icon="trash" label={`Retirer ${email}`} danger onClick={() => retirerDestinataire(email)} />
                    </li>
                  ))}
                  {notifs.destinataires.length === 0 && (
                    <li className="text-sm text-(--terracotta)">Aucune adresse : personne ne sera prévenu.</li>
                  )}
                </ul>
                {erreursNotifs.destinataires && (
                  <p className="mt-2 text-xs text-(--terracotta)">{erreursNotifs.destinataires}</p>
                )}

                {/* Ajout d'une adresse (touche Entrée ou bouton) */}
                <Field error={erreurEmail} className="mt-3">
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      aria-label="Nouvelle adresse e-mail"
                      placeholder="nom@exemple.tn"
                      value={nouvelEmail}
                      onChange={(e) => setNouvelEmail(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && ajouterDestinataire()}
                      invalid={!!erreurEmail}
                    />
                    <Button variant="secondary" icon="plus" onClick={ajouterDestinataire} className="shrink-0">
                      Ajouter
                    </Button>
                  </div>
                </Field>
              </div>

              <div className="space-y-3 border-t border-(--line) pt-4">
                <p className="text-xs font-semibold text-(--ink)">Être prévenu pour</p>
                <div className="flex flex-col gap-3">
                  <Switch
                    checked={notifs.etudes}
                    onChange={(v) => setNotifs({ ...notifs, etudes: v })}
                    label="Nouvelles demandes d'étude"
                  />
                  <Switch
                    checked={notifs.messages}
                    onChange={(v) => setNotifs({ ...notifs, messages: v })}
                    label="Nouveaux messages de contact"
                  />
                  <Switch
                    checked={notifs.devisPanier}
                    onChange={(v) => setNotifs({ ...notifs, devisPanier: v })}
                    label="Nouvelles demandes de devis (panier)"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  variant="sun"
                  icon="check"
                  disabled={sectionEnCours === "notifications"}
                  onClick={() =>
                    enregistrer("notifications", notifs, verifierNotifications, enregistrerNotifications, "Notifications enregistrées")
                  }
                >
                  {sectionEnCours === "notifications" ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* ===== d) Devis & stock ===== */}
          <Card>
            <CardHeader title="Devis & stock" description="Valeurs proposées par défaut, modifiables au cas par cas." />
            <CardBody className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="TVA par défaut (%)" htmlFor="tva" error={erreursDevis.tauxTva}>
                  <NumberInput
                    id="tva"
                    value={devis.tauxTva}
                    onChange={(n) => setDevis({ ...devis, tauxTva: n })}
                    decimales={2} // 19, ou 13,5 si le taux change un jour (2 décimales dans la base)
                    max={100} // un taux de TVA ne dépasse pas 100 %
                    className="input-class"
                  />
                </Field>
                <Field label="Validité (jours)" htmlFor="validite" error={erreursDevis.validiteJours}>
                  <NumberInput
                    id="validite"
                    value={devis.validiteJours}
                    onChange={(n) => setDevis({ ...devis, validiteJours: n })}
                    className="input-class"
                  />
                </Field>
                <Field label="Seuil alerte stock" htmlFor="seuil" hint="Nouveaux produits" error={erreursDevis.seuilAlerteStock}>
                  <NumberInput
                    id="seuil"
                    value={devis.seuilAlerteStock}
                    onChange={(n) => setDevis({ ...devis, seuilAlerteStock: n })}
                    className="input-class"
                  />
                </Field>
              </div>

              <Field label="Texte de bas de devis" htmlFor="texte" error={erreursDevis.texteBasDePage}>
                <Textarea
                  id="texte"
                  rows={3}
                  value={devis.texteBasDePage}
                  onChange={(e) => setDevis({ ...devis, texteBasDePage: e.target.value })}
                  invalid={!!erreursDevis.texteBasDePage}
                />
              </Field>

              {/* Aperçu de la mention imprimée en bas du devis */}
              <div className="rounded-xl border border-dashed border-(--line) bg-(--cream) p-3">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-(--slate)">Aperçu sur le devis</p>
                <p className="text-xs text-(--slate)">
                  Devis valable {devis.validiteJours} jour{devis.validiteJours > 1 ? "s" : ""}. {devis.texteBasDePage}
                </p>
              </div>

              <div className="flex justify-end">
                <Button
                  variant="sun"
                  icon="check"
                  disabled={sectionEnCours === "devis"}
                  onClick={() =>
                    enregistrer("devis", devis, verifierDevisStock, enregistrerDevisStock, "Réglages des devis et du stock enregistrés")
                  }
                >
                  {sectionEnCours === "devis" ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
