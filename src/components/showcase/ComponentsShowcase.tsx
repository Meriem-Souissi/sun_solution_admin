"use client";

import { useState, type ReactNode } from "react";
import Badge, { HighlightBadge, StatusBadge } from "@/components/ui/Badge";
import Button, { IconButton } from "@/components/ui/Button";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import DataTable, { type Column } from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import { Field, Input, RadioCards, SearchInput, Select, Switch, Textarea } from "@/components/ui/Field";
import FileDropzone, { type LocalFile } from "@/components/ui/FileDropzone";
import Modal, { ConfirmDialog } from "@/components/ui/Modal";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import {
  DEVIS_PANIER_STATUTS,
  ETUDE_STATUTS,
  MESSAGE_STATUTS,
  PUBLICATION_STATUTS,
  VISIBILITE_STATUTS,
} from "@/lib/statuts";
import { demoEtudeStatuts, demoProduits, type DemoProduit } from "@/mocks/demo";

/* Vitrine des composants de base (étape 1) — sert de référence visuelle. */

const PALETTE = [
  { name: "--forest", hex: "#144870", use: "Bleu principal" },
  { name: "--forest-deep", hex: "#0e3555", use: "Menu latéral" },
  { name: "--forest-soft", hex: "#2c6b93", use: "Survols, liens" },
  { name: "--sky", hex: "#6fa3d6", use: "Informations" },
  { name: "--gold", hex: "#e8951a", use: "Accent, badges" },
  { name: "--sun", hex: "linear-gradient(135deg,#b8420f,#d97f1e)", use: "Actions principales" },
  { name: "--terracotta", hex: "#d92115", use: "Suppression, alertes" },
  { name: "--ink", hex: "#17242e", use: "Texte" },
  { name: "--slate", hex: "#59636b", use: "Texte secondaire" },
  { name: "--line", hex: "#e3dfd3", use: "Bordures" },
  { name: "--sage", hex: "#eaf0f4", use: "Fonds doux" },
  { name: "--cream", hex: "#faf7f1", use: "Fond général" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>{children}</CardBody>
    </Card>
  );
}

export default function ComponentsShowcase() {
  const toast = useToast();
  const [produits, setProduits] = useState(demoProduits);
  const [modalOpen, setModalOpen] = useState(false);
  const [toDelete, setToDelete] = useState<DemoProduit | null>(null);
  const [clientType, setClientType] = useState("physique");
  const [enLigne, setEnLigne] = useState(true);
  const [images, setImages] = useState<LocalFile[]>([]);
  const [fiches, setFiches] = useState<LocalFile[]>([]);
  const [recherche, setRecherche] = useState("");

  const filtres = produits.filter((p) =>
    (p.nom + p.categorie + p.marque).toLowerCase().includes(recherche.toLowerCase()),
  );

  const columns: Column<DemoProduit>[] = [
    {
      key: "nom",
      header: "Produit",
      sortValue: (p) => p.nom,
      render: (p) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{p.nom}</span>
          {p.topVente && <HighlightBadge>Top Vente</HighlightBadge>}
        </div>
      ),
    },
    { key: "categorie", header: "Catégorie", sortValue: (p) => p.categorie, render: (p) => p.categorie, hideOnMobile: true },
    { key: "marque", header: "Marque", sortValue: (p) => p.marque, render: (p) => p.marque },
    {
      key: "visibilite",
      header: "Statut",
      render: (p) => <StatusBadge statut={VISIBILITE_STATUTS[p.visibilite]} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <IconButton icon="edit" label="Modifier" onClick={() => toast(`Modification de « ${p.nom} » (démo)`, "info")} />
          <IconButton icon="trash" label="Supprimer" danger onClick={() => setToDelete(p)} />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Étape 1"
        title="Composants de base"
        description="Référence visuelle des éléments réutilisés dans tout l'espace admin, aux couleurs de Sun Solution."
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Composants" }]}
        actions={
          <>
            <Button variant="secondary" icon="download">Exporter</Button>
            <Button variant="sun" icon="plus">Ajouter</Button>
          </>
        }
      />

      <div className="space-y-6">
        {/* Palette */}
        <Section title="Palette de couleurs (identique au site)">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {PALETTE.map((c) => (
              <div key={c.name} className="overflow-hidden rounded-xl border border-(--line)">
                <div className="h-14" style={{ background: `var(${c.name})` }} />
                <div className="bg-white px-3 py-2">
                  <p className="text-xs font-semibold text-(--ink)">{c.use}</p>
                  <p className="truncate font-mono text-[11px] text-(--slate)">{c.name}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Boutons */}
        <Section title="Boutons">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="sun" icon="plus">Action principale</Button>
            <Button variant="primary">Bleu marine</Button>
            <Button variant="secondary" icon="eye">Secondaire</Button>
            <Button variant="ghost">Discret</Button>
            <Button variant="danger" icon="trash">Supprimer</Button>
            <Button variant="primary" size="sm" icon="check">Petit</Button>
            <Button variant="secondary" disabled>Désactivé</Button>
            <IconButton icon="edit" label="Modifier" />
            <IconButton icon="trash" label="Supprimer" danger />
          </div>
        </Section>

        {/* Pastilles */}
        <Section title="Pastilles de statut">
          <div className="space-y-4 text-sm">
            <Row label="Études gratuites">
              {demoEtudeStatuts.map((s) => (
                <StatusBadge key={s} statut={ETUDE_STATUTS[s]} />
              ))}
            </Row>
            <Row label="Messages">
              {Object.values(MESSAGE_STATUTS).map((s) => (
                <StatusBadge key={s.label} statut={s} />
              ))}
            </Row>
            <Row label="Devis (panier)">
              {Object.values(DEVIS_PANIER_STATUTS).map((s) => (
                <StatusBadge key={s.label} statut={s} />
              ))}
            </Row>
            <Row label="Publication">
              {Object.values(PUBLICATION_STATUTS).map((s) => (
                <StatusBadge key={s.label} statut={s} />
              ))}
              {Object.values(VISIBILITE_STATUTS).map((s) => (
                <StatusBadge key={s.label} statut={s} />
              ))}
            </Row>
            <Row label="Divers">
              <HighlightBadge>Top Vente</HighlightBadge>
              <Badge tone="forest">Résidentiel & Tertiaire</Badge>
              <Badge tone="info">Autoproduction</Badge>
              <Badge tone="gold">Pompage</Badge>
            </Row>
          </div>
        </Section>

        {/* Chiffres clés */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Études ce mois-ci" value={18} icon="clipboard" accent="gold" trend="+4 vs. mois dernier" />
          <StatCard label="Messages non lus" value={3} icon="mail" accent="sky" trend="1 en retard (> 48h)" />
          <StatCard label="Devis panier" value={2} icon="cart" accent="terracotta" />
          <StatCard label="Puissance installée" value="1,7 MWc" icon="sun" />
        </div>

        {/* Formulaires */}
        <Section title="Champs de formulaire">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Nom complet" htmlFor="demo-nom" required>
              <Input id="demo-nom" placeholder="Votre nom" />
            </Field>
            <Field label="Téléphone" htmlFor="demo-tel" required error="Numéro de téléphone invalide.">
              <Input id="demo-tel" defaultValue="+216 12" invalid />
            </Field>
            <Field label="Catégorie" htmlFor="demo-cat" hint="Utilisée pour le filtre sur la page Équipements.">
              <Select
                id="demo-cat"
                placeholder="Choisir une catégorie"
                options={[
                  { value: "panneaux", label: "Panneaux solaires" },
                  { value: "onduleurs", label: "Onduleurs" },
                  { value: "batteries", label: "Stockage & Batteries" },
                  { value: "variateurs", label: "Variateurs solaires" },
                ]}
              />
            </Field>
            <Field label="Recherche">
              <SearchInput placeholder="Rechercher…" />
            </Field>
            <Field label="Type de client" required>
              <RadioCards
                name="demo-client"
                value={clientType}
                onChange={setClientType}
                options={[
                  { value: "physique", label: "Personne physique" },
                  { value: "morale", label: "Raison sociale" },
                ]}
              />
            </Field>
            <Field label="Visibilité">
              <Switch checked={enLigne} onChange={setEnLigne} label={enLigne ? "En ligne sur le site" : "Masqué"} />
            </Field>
            <Field label="Message" htmlFor="demo-msg" className="md:col-span-2">
              <Textarea id="demo-msg" placeholder="Votre message…" />
            </Field>
          </div>
        </Section>

        {/* Envoi de fichiers */}
        <Section title="Envoi d'images et de fiches techniques (aperçu local)">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Images du produit">
              <FileDropzone
                accept="image/*"
                multiple
                value={images}
                onChange={setImages}
                hint="JPG, PNG ou WebP — plusieurs fichiers possibles"
              />
            </Field>
            <Field label="Fiche technique (PDF)">
              <FileDropzone
                accept="application/pdf"
                value={fiches}
                onChange={setFiches}
                label="Déposez la fiche technique PDF"
                hint="Un seul fichier"
              />
            </Field>
          </div>
        </Section>

        {/* Tableau */}
        <Card className="overflow-hidden">
          <CardHeader
            title="Tableau de données (tri + pagination)"
            description="Cliquez sur un en-tête pour trier. Les suppressions sont simulées."
            actions={
              <SearchInput
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Filtrer…"
                className="w-56"
              />
            }
          />
          <DataTable
            columns={columns}
            rows={filtres}
            rowKey={(p) => p.id}
            pageSize={5}
            empty={
              <EmptyState
                icon="search"
                title="Aucun produit trouvé"
                description="Modifiez votre recherche ou réinitialisez les filtres."
                action={<Button variant="secondary" onClick={() => setRecherche("")}>Réinitialiser</Button>}
              />
            }
          />
        </Card>

        {/* Fenêtres et notifications */}
        <Section title="Fenêtres et notifications">
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" icon="eye" onClick={() => setModalOpen(true)}>Ouvrir une fenêtre</Button>
            <Button variant="secondary" onClick={() => toast("Modifications enregistrées")}>Notification succès</Button>
            <Button variant="secondary" onClick={() => toast("Une erreur est survenue", "error")}>Notification erreur</Button>
            <Button variant="secondary" onClick={() => toast("Réponse simulée : aucun e-mail envoyé", "info")}>Notification info</Button>
          </div>
        </Section>

        <Section title="État vide">
          <EmptyState
            icon="inbox"
            title="Aucun message pour le moment"
            description="Les messages envoyés depuis le formulaire de contact du site apparaîtront ici."
          />
        </Section>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Changer le statut"
        description="Demande d'étude — exemple de fenêtre"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Annuler</Button>
            <Button
              variant="sun"
              icon="check"
              onClick={() => {
                setModalOpen(false);
                toast("Statut mis à jour");
              }}
            >
              Enregistrer
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Nouveau statut">
            <Select options={demoEtudeStatuts.map((s) => ({ value: s, label: ETUDE_STATUTS[s].label }))} />
          </Field>
          <Field label="Note interne">
            <Textarea rows={3} placeholder="Ex. : visite technique fixée au 02/12 à 10h" />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return;
          setProduits((l) => l.filter((p) => p.id !== toDelete.id));
          toast(`« ${toDelete.nom} » supprimé (démo)`);
        }}
        title="Supprimer ce produit ?"
        message={`« ${toDelete?.nom ?? ""} » sera retiré du catalogue. Cette action est simulée et sera annulée au rechargement.`}
        confirmLabel="Supprimer"
        danger
      />
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <span className="w-36 shrink-0 text-xs font-semibold uppercase tracking-wide text-(--slate)">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
