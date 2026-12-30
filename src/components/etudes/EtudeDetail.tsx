"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ResultatAction } from "@/actions/equipements";
import {
  ajouterNote,
  changerStatutEtude,
  enregistrerDevisEtude,
  planifierVisite,
  retirerVisite,
  supprimerEtude,
  supprimerNote,
} from "@/actions/etudes";
import DevisEditor from "@/components/devis/DevisEditor";
import { demarrerChargement } from "@/components/layout/BarreProgression";
import { StatusBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { cn } from "@/lib/cn";
import {
  depuisChampDate,
  formatDate,
  formatDateTime,
  versChampDate,
} from "@/lib/format";
import {
  ETUDE_STATUTS,
  ORDRE_PROCEDURE,
  TYPE_CLIENT_LABELS,
  TYPE_PROJET_LABELS,
} from "@/lib/statuts";
import { NOTE_MAX, verifierDateVisite, verifierNote } from "@/lib/validationEtude";
import type { DocumentJoint, Etude, EtudeStatut, InfoLigne, ProduitDevis, ReglagesDevis } from "@/types";

/*
  Fiche détaillée d'une demande d'étude (lue dans la base par la page).
  - Colonne principale : les 3 étapes du formulaire, les documents, le devis.
  - Colonne de droite : suivi (statut, visite technique), historique, notes.
  Statut, visite, notes, devis et suppression sont enregistrés dans la base (src/actions/etudes.ts) :
  après chaque action, Next réaffiche la fiche avec les données à jour (pas de copie locale).
*/

export default function EtudeDetail({
  etude,
  reglagesDevis,
  produits,
  maintenant,
}: {
  etude: Etude;
  reglagesDevis: ReglagesDevis; // lus dans la base par la page, transmis à l'éditeur de devis
  produits: ProduitDevis[]; // catalogue (suggestions et stock de l'éditeur de devis)
  maintenant: string; // heure de référence calculée par la page (texte ISO)
}) {
  const toast = useToast();
  const router = useRouter();

  // Données affichées : celles de la base (props). Après une action, revalidatePath()
  // fait relire la fiche par le serveur, et ces valeurs se mettent à jour toutes seules.
  const statut = etude.statut;
  const visite = etude.visiteTechnique ?? "";
  const devisEnregistre = etude.devisEnregistre; // absent si le devis n'a jamais été enregistré

  // Valeurs des champs de saisie (avant validation)
  const [statutChoisi, setStatutChoisi] = useState<EtudeStatut>(etude.statut);
  const [champVisite, setChampVisite] = useState(
    etude.visiteTechnique ? versChampDate(etude.visiteTechnique) : "",
  );
  const [nouvelleNote, setNouvelleNote] = useState("");

  // Une action est en cours : tous les boutons sont grisés (pas de double clic)
  const [enCours, setEnCours] = useState(false);
  // Fenêtres de confirmation : suppression de la demande, ou de la note dont l'id est gardé ici
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const [noteASupprimer, setNoteASupprimer] = useState<string | null>(null);

  /* ---------- Actions (enregistrées dans la base) ---------- */

  // Appelle une Server Action en grisant les boutons, puis affiche le toast.
  // Renvoie true si l'action a réussi.
  async function appeler(action: () => Promise<ResultatAction>, confirmation: string) {
    setEnCours(true);
    let resultat: ResultatAction;
    try {
      resultat = await action();
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setEnCours(false);

    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return false;
    }
    toast(confirmation);
    return true;
  }

  function changerStatut() {
    if (statutChoisi === statut) return;
    // On envoie aussi le statut AFFICHÉ : le serveur refuse si quelqu'un l'a changé entre-temps
    appeler(
      () => changerStatutEtude(etude.id, statut, statutChoisi),
      `Statut mis à jour : ${ETUDE_STATUTS[statutChoisi].label}`,
    );
  }

  function enregistrerVisite() {
    if (!champVisite) return;
    const dateIso = depuisChampDate(champVisite);
    // Même règle que le serveur, pour un message immédiat (de 1 an avant à 2 ans après)
    const erreur = verifierDateVisite(dateIso);
    if (erreur) {
      toast(erreur, "error");
      return;
    }
    appeler(() => planifierVisite(etude.id, dateIso), "Visite technique enregistrée");
  }

  async function annulerVisite() {
    const ok = await appeler(() => retirerVisite(etude.id), "Visite technique retirée");
    if (ok) setChampVisite("");
  }

  async function ajouterLaNote() {
    const erreur = verifierNote(nouvelleNote);
    if (erreur) {
      toast(erreur, "error");
      return;
    }
    const ok = await appeler(() => ajouterNote(etude.id, nouvelleNote), "Note ajoutée");
    if (ok) setNouvelleNote(""); // en cas d'erreur, le texte reste dans la zone
  }

  function supprimerLaNote(noteId: string) {
    appeler(() => supprimerNote(noteId), "Note supprimée");
  }

  async function supprimerLaDemande() {
    const ok = await appeler(() => supprimerEtude(etude.id), `Demande ${etude.reference} supprimée`);
    if (!ok) return;
    // Retour à la liste ; replace : « Précédent » ne ramène pas sur une fiche supprimée
    demarrerChargement();
    router.replace("/etudes");
  }

  /* ---------- Liens de contact ---------- */
  // WhatsApp attend le numéro sans « + » ni espaces : 21622345678
  const numeroWhatsApp = etude.telephone.replace(/\D/g, "");
  const sujetEmail = encodeURIComponent(
    `Votre demande d'étude ${etude.reference} — Sun Solution`,
  );

  // Étape 1 du formulaire, présentée comme les étapes 2 et 3
  const etape1: InfoLigne[] = [
    { label: "Nom complet", valeur: etude.nom },
    { label: "Téléphone", valeur: etude.telephone },
    { label: "E-mail", valeur: etude.email },
    { label: "Adresse", valeur: etude.adresse },
    { label: "Type de client", valeur: TYPE_CLIENT_LABELS[etude.typeClient] },
    ...(etude.matricule
      ? [{ label: "Matricule fiscal", valeur: etude.matricule }]
      : []),
    { label: "Type de projet", valeur: TYPE_PROJET_LABELS[etude.typeProjet] },
    { label: "Reçue le", valeur: formatDateTime(etude.dateCreation) },
  ];

  return (
    <>
      <PageHeader
        eyebrow={etude.reference}
        title={etude.nom}
        breadcrumb={[
          { label: "Accueil", href: "/" },
          { label: "Études", href: "/etudes" },
          { label: etude.reference },
        ]}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button
              href={`tel:${etude.telephone.replace(/\s/g, "")}`}
              externe
              variant="secondary"
              icon="phone"
            >
              Appeler
            </Button>
            <Button
              href={`mailto:${etude.email}?subject=${sujetEmail}`}
              externe
              variant="secondary"
              icon="mail"
            >
              E-mail
            </Button>
            <Button
              href={`https://wa.me/${numeroWhatsApp}`}
              externe
              variant="secondary"
              icon="whatsapp"
            >
              WhatsApp
            </Button>
            <Button
              variant="primary"
              icon="download"
              onClick={() => window.print()}
            >
              Exporter en PDF
            </Button>
          </div>
        }
      />

      {/* ----- Avancement dans la procédure ----- */}
      <Card className="mb-6">
        <CardBody>
          {statut === "perdu" ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-(--terracotta)">
              <Icon name="alert" size={18} />
              Dossier perdu — le client n&apos;a pas donné suite.
            </p>
          ) : (
            <Procedure statut={statut} />
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        {/* min-w-0 : la colonne peut être plus étroite que son contenu (le tableau du devis défile au lieu d'élargir la page) */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Étape 1 — Vos informations" />
            <CardBody>
              <ListeInfos lignes={etape1} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Étape 2 — Détails du projet"
              description={TYPE_PROJET_LABELS[etude.typeProjet]}
            />
            <CardBody>
              <ListeInfos lignes={etude.etape2} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Étape 3 — Dimensions de l'installation" />
            <CardBody>
              <ListeInfos lignes={etude.etape3} />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Documents joints"
              description="Fichiers envoyés par le client avec le formulaire"
            />
            <CardBody>
              {etude.documents.length === 0 ? (
                <p className="text-sm text-(--slate)">
                  Aucun document joint pour ce type de projet.
                </p>
              ) : (
                <div className="space-y-4">
                  {/* Un groupe par rubrique (« Les 12 dernières factures »…) */}
                  {parRubrique(etude.documents).map(([rubrique, docs]) => (
                    <div key={rubrique || "demo"}>
                      {rubrique && (
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-(--slate)">
                          {rubrique} · {docs.length}
                        </p>
                      )}
                      <ul className="grid gap-2 sm:grid-cols-2">
                        {docs.map((doc) => (
                          <li
                            key={doc.id}
                            className="flex items-center gap-3 rounded-xl border border-(--line) p-3"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--danger-bg) text-(--terracotta)">
                              <Icon name="file" size={18} />
                            </span>
                            <span
                              className="min-w-0 flex-1 truncate text-sm font-medium"
                              title={doc.nom}
                            >
                              {doc.nom}
                            </span>
                            {doc.ouvrable ? (
                              /* Vrai fichier : ouvert dans un nouvel onglet par la route privée
                                 (même apparence qu'un IconButton) */
                              <a
                                href={`/api/etudes/documents/${doc.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Ouvrir ${doc.nom}`}
                                title={`Ouvrir ${doc.nom}`}
                                className="inline-flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-full border border-(--line) bg-white text-(--forest) transition-colors hover:border-(--forest) hover:bg-(--forest) hover:text-(--cream)"
                              >
                                <Icon name="eye" size={16} />
                              </a>
                            ) : (
                              <IconButton
                                icon="eye"
                                label={`Ouvrir ${doc.nom}`}
                                onClick={() =>
                                  toast("Aperçu indisponible : fichier fictif", "info")
                                }
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card className="print:hidden">
            <CardHeader
              title="Devis"
              description="Les prix sont saisis ici et n'apparaissent que sur le devis"
            />
            <CardBody>
              <DevisEditor
                lignesInitiales={etude.devis}
                // Devis déjà enregistré : SON taux ; sinon le taux par défaut des Paramètres
                tauxTvaInitial={devisEnregistre?.tauxTva}
                reglages={reglagesDevis}
                produits={produits}
                // Date du devis : celle du dernier enregistrement (aujourd'hui s'il n'a jamais été enregistré)
                date={devisEnregistre?.dateModification ?? maintenant}
                dernierEnregistrement={
                  devisEnregistre && { date: devisEnregistre.dateModification, par: devisEnregistre.enregistrePar }
                }
                // On envoie aussi la date du dernier enregistrement VU : le serveur refuse
                // si quelqu'un a enregistré ce devis entre-temps
                enregistrer={(lignes, tauxTva) =>
                  enregistrerDevisEtude(etude.id, devisEnregistre?.dateModification ?? null, lignes, tauxTva)
                }
                // « DV- » + référence de l'étude : DV-ET-2026-006 (jamais le même qu'un devis panier)
                numero={`DV-${etude.reference}`}
                client={{
                  nom: etude.nom,
                  adresse: etude.adresse,
                  telephone: etude.telephone,
                  email: etude.email,
                }}
              />
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          {/* Suivi : statut + visite technique */}
          <Card className="print:hidden">
            <CardHeader title="Suivi du dossier" />
            <CardBody className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-(--slate)">Statut actuel</span>
                <StatusBadge statut={ETUDE_STATUTS[statut]} />
              </div>

              <Field label="Changer le statut" htmlFor="statut">
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <Select
                      id="statut"
                      value={statutChoisi}
                      onChange={(e) =>
                        setStatutChoisi(e.target.value as EtudeStatut)
                      }
                      options={(
                        Object.keys(ETUDE_STATUTS) as EtudeStatut[]
                      ).map((s) => ({
                        value: s,
                        label: ETUDE_STATUTS[s].label,
                      }))}
                    />
                  </div>
                  <Button
                    variant="primary"
                    onClick={changerStatut}
                    disabled={enCours || statutChoisi === statut}
                    className="shrink-0"
                  >
                    OK
                  </Button>
                </div>
              </Field>

              <Field
                label="Visite technique"
                htmlFor="visite"
                hint={
                  // Visite passée → « Effectuée le… » ; visite à venir → « Prévue le… »
                  visite
                    ? `${new Date(visite) < new Date(maintenant) ? "Effectuée" : "Prévue"} le ${formatDateTime(visite)}`
                    : "Aucune visite planifiée"
                }
              >
                <div className="flex gap-2">
                  <Input
                    id="visite"
                    type="datetime-local"
                    value={champVisite}
                    onChange={(e) => setChampVisite(e.target.value)}
                    className="min-w-0" // permet au champ date de rétrécir dans une colonne étroite
                  />
                  <Button
                    variant="primary"
                    onClick={enregistrerVisite}
                    disabled={enCours || !champVisite}
                    className="shrink-0"
                  >
                    OK
                  </Button>
                </div>
                {/* Visite annulée : on retire la date enregistrée */}
                {visite && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="x"
                    onClick={annulerVisite}
                    disabled={enCours}
                    className="mt-2"
                  >
                    Retirer la visite
                  </Button>
                )}
              </Field>

              {/* Suppression définitive (doublon, spam…) : demande une confirmation */}
              <div className="border-t border-(--line) pt-4">
                <Button
                  variant="ghost"
                  icon="trash"
                  onClick={() => setConfirmerSuppression(true)}
                  disabled={enCours}
                >
                  Supprimer la demande
                </Button>
              </div>
            </CardBody>
          </Card>

          {/* Historique des statuts */}
          <Card>
            <CardHeader title="Historique" />
            <CardBody>
              <ol className="relative space-y-4 border-l-2 border-(--line) pl-5">
                {[...etude.historique].reverse().map((h, i) => (
                  <li key={`${h.statut}-${i}`} className="relative">
                    {/* Point sur la ligne verticale : doré pour l'étape la plus récente */}
                    <span
                      className={cn(
                        "absolute -left-6.75 top-1 h-3 w-3 rounded-full border-2 border-white",
                        i === 0 ? "bg-(--gold)" : "bg-(--forest-soft)",
                      )}
                    />
                    <p className="text-sm font-semibold text-(--ink)">
                      {ETUDE_STATUTS[h.statut].label}
                    </p>
                    <p className="text-xs text-(--slate)">
                      {formatDate(h.date)}
                      {/* Qui a fait le changement ; la 1re étape vient du formulaire du site */}
                      {h.auteur
                        ? ` · par ${h.auteur}`
                        : h.statut === "nouveau"
                          ? " · reçue depuis le site"
                          : ""}
                    </p>
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>

          {/* Notes internes */}
          <Card>
            <CardHeader
              title="Notes internes"
              description="Visibles uniquement dans l'admin"
            />
            <CardBody className="space-y-4">
              <div className="space-y-2 print:hidden">
                <Textarea
                  rows={3}
                  aria-label="Nouvelle note"
                  placeholder="Ex. : client rappelé, visite confirmée…"
                  value={nouvelleNote}
                  onChange={(e) => setNouvelleNote(e.target.value)}
                  maxLength={NOTE_MAX}
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon="plus"
                  onClick={ajouterLaNote}
                  disabled={enCours || !nouvelleNote.trim()}
                >
                  Ajouter la note
                </Button>
              </div>

              {etude.notes.length === 0 ? (
                <p className="text-sm text-(--slate)">
                  Aucune note pour le moment.
                </p>
              ) : (
                <ul className="space-y-3">
                  {etude.notes.map((n) => (
                    <li key={n.id} className="flex items-start gap-2 rounded-xl bg-(--cream) p-3">
                      <div className="min-w-0 flex-1">
                        {/* whitespace-pre-line : garde les retours à la ligne de la note */}
                        <p className="whitespace-pre-line wrap-break-word text-sm text-(--ink)">{n.texte}</p>
                        <p className="mt-1 text-[11px] text-(--slate)">
                          {formatDateTime(n.date)}
                          {n.auteur && ` · ${n.auteur}`}
                        </p>
                      </div>
                      {/* Seul l'auteur de la note peut la supprimer */}
                      {n.supprimable && (
                        <span className="print:hidden">
                          <IconButton
                            icon="trash"
                            label="Supprimer cette note"
                            danger
                            disabled={enCours}
                            onClick={() => setNoteASupprimer(n.id)}
                          />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmerSuppression}
        onClose={() => setConfirmerSuppression(false)}
        onConfirm={supprimerLaDemande}
        title="Supprimer cette demande ?"
        message={`La demande ${etude.reference} de ${etude.nom} sera supprimée définitivement, avec son historique, ses notes, ses documents et son devis.`}
        confirmLabel="Supprimer"
        danger
      />
      <ConfirmDialog
        open={noteASupprimer !== null}
        onClose={() => setNoteASupprimer(null)}
        onConfirm={() => {
          if (noteASupprimer) supprimerLaNote(noteASupprimer);
        }}
        title="Supprimer cette note ?"
        message="La note sera supprimée définitivement."
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}

/* Grille « libellé : valeur » utilisée pour les 3 étapes du formulaire. */
function ListeInfos({ lignes }: { lignes: InfoLigne[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {lignes.map((l) => (
        <div key={l.label}>
          <dt className="text-xs font-semibold uppercase tracking-wide text-(--slate)">
            {l.label}
          </dt>
          <dd className="mt-0.5 text-sm text-(--ink)">{l.valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

/* Frise des étapes de la procédure : étapes passées en bleu, actuelle en doré. */
function Procedure({ statut }: { statut: EtudeStatut }) {
  const indexActuel = ORDRE_PROCEDURE.indexOf(statut);

  return (
    <ol className="no-scrollbar flex gap-1 overflow-x-auto">
      {ORDRE_PROCEDURE.map((etape, i) => {
        const passee = i < indexActuel;
        const actuelle = i === indexActuel;
        return (
          <li
            key={etape}
            className="flex min-w-24 flex-1 flex-col items-center gap-2 text-center"
          >
            <div className="flex w-full items-center">
              {/* Trait à gauche du cercle (absent pour la première étape) */}
              <span
                className={cn(
                  "h-0.5 flex-1",
                  i === 0
                    ? "invisible"
                    : i <= indexActuel
                      ? "bg-(--forest)"
                      : "bg-(--line)",
                )}
              />
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                  passee && "bg-(--forest) text-(--cream)",
                  actuelle &&
                    "bg-(image:--sun) text-white ring-4 ring-(--warning-bg)",
                  !passee &&
                    !actuelle &&
                    "border-2 border-(--line) bg-white text-(--slate)",
                )}
              >
                {passee ? <Icon name="check" size={15} /> : i + 1}
              </span>
              {/* Trait à droite du cercle (absent pour la dernière étape) */}
              <span
                className={cn(
                  "h-0.5 flex-1",
                  i === ORDRE_PROCEDURE.length - 1
                    ? "invisible"
                    : i < indexActuel
                      ? "bg-(--forest)"
                      : "bg-(--line)",
                )}
              />
            </div>
            <span
              className={cn(
                "text-[11px] leading-tight",
                actuelle ? "font-bold text-(--ink)" : "text-(--slate)",
              )}
            >
              {ETUDE_STATUTS[etape].label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Regroupe les documents par rubrique, dans l'ordre reçu.
 * Rubrique vide ("") : documents fictifs des données de démo (affichés sans titre).
 */
function parRubrique(documents: DocumentJoint[]) {
  const groupes = new Map<string, DocumentJoint[]>();
  for (const doc of documents) {
    const rubrique = doc.rubrique ?? "";
    groupes.set(rubrique, [...(groupes.get(rubrique) ?? []), doc]);
  }
  return [...groupes];
}
