"use client";

import { useState } from "react";
import DevisEditor from "@/components/devis/DevisEditor";
import { StatusBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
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
import type { Etude, EtudeStatut, InfoLigne, ReglagesDevis } from "@/types";

/*
  Fiche détaillée d'une demande d'étude.
  - Colonne principale : les 3 étapes du formulaire, les documents, le devis.
  - Colonne de droite : suivi (statut, visite technique), historique, notes.
  La demande est lue dans la base (src/lib/donnees/etudes.ts).
  ⚠️ Les boutons (statut, visite, note, devis) ne modifient encore que la page (état local) :
  ils seront branchés sur la base aux étapes E2 et E3.
*/

export default function EtudeDetail({
  etude,
  reglagesDevis,
  maintenant,
}: {
  etude: Etude;
  reglagesDevis: ReglagesDevis; // lus dans la base par la page, transmis à l'éditeur de devis
  maintenant: string; // heure de référence calculée par la page (texte ISO)
}) {
  const toast = useToast();

  // Données modifiables du dossier
  const [statut, setStatut] = useState<EtudeStatut>(etude.statut);
  const [historique, setHistorique] = useState(etude.historique);
  const [notes, setNotes] = useState(etude.notes);
  const [visite, setVisite] = useState(etude.visiteTechnique ?? "");

  // Valeurs des champs de saisie (avant validation)
  const [statutChoisi, setStatutChoisi] = useState<EtudeStatut>(etude.statut);
  const [champVisite, setChampVisite] = useState(
    etude.visiteTechnique ? versChampDate(etude.visiteTechnique) : "",
  );
  const [nouvelleNote, setNouvelleNote] = useState("");

  /* ---------- Actions ---------- */

  function changerStatut() {
    if (statutChoisi === statut) return;
    setStatut(statutChoisi);
    // On ajoute le changement à l'historique
    setHistorique([
      ...historique,
      { statut: statutChoisi, date: new Date().toISOString(), auteur: null }, // démo : pas encore enregistré
    ]);
    toast(`Statut mis à jour : ${ETUDE_STATUTS[statutChoisi].label} (démo)`);
  }

  function enregistrerVisite() {
    if (!champVisite) return;
    setVisite(depuisChampDate(champVisite));
    toast("Visite technique enregistrée (démo)");
  }

  function ajouterNote() {
    if (!nouvelleNote.trim()) return;
    const note = {
      id: `note-${notes.length + 1}`,
      texte: nouvelleNote.trim(),
      date: new Date().toISOString(),
      auteur: "", // démo : pas encore enregistré
    };
    setNotes([note, ...notes]); // la plus récente en premier
    setNouvelleNote("");
    toast("Note ajoutée (démo)");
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
                <ul className="grid gap-2 sm:grid-cols-2">
                  {etude.documents.map((doc) => (
                    <li
                      key={doc}
                      className="flex items-center gap-3 rounded-xl border border-(--line) p-3"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-(--danger-bg) text-(--terracotta)">
                        <Icon name="file" size={18} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">
                        {doc}
                      </span>
                      <IconButton
                        icon="eye"
                        label={`Ouvrir ${doc}`}
                        onClick={() =>
                          toast("Aperçu indisponible : fichier fictif", "info")
                        }
                      />
                    </li>
                  ))}
                </ul>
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
                reglages={reglagesDevis}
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
                    disabled={statutChoisi === statut}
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
                    disabled={!champVisite}
                    className="shrink-0"
                  >
                    OK
                  </Button>
                </div>
              </Field>
            </CardBody>
          </Card>

          {/* Historique des statuts */}
          <Card>
            <CardHeader title="Historique" />
            <CardBody>
              <ol className="relative space-y-4 border-l-2 border-(--line) pl-5">
                {[...historique].reverse().map((h, i) => (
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
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon="plus"
                  onClick={ajouterNote}
                  disabled={!nouvelleNote.trim()}
                >
                  Ajouter la note
                </Button>
              </div>

              {notes.length === 0 ? (
                <p className="text-sm text-(--slate)">
                  Aucune note pour le moment.
                </p>
              ) : (
                <ul className="space-y-3">
                  {notes.map((n) => (
                    <li key={n.id} className="rounded-xl bg-(--cream) p-3">
                      <p className="text-sm text-(--ink)">{n.texte}</p>
                      <p className="mt-1 text-[11px] text-(--slate)">
                        {formatDateTime(n.date)}
                        {n.auteur && ` · ${n.auteur}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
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
