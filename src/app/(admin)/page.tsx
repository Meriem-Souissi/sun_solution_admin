import Link from "next/link";
import Badge, { StatusBadge } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import EtudesParMoisChart, {
  COULEURS_PROJET,
} from "@/components/dashboard/EtudesParMoisChart";
import { delaiReponse } from "@/lib/delai";
import { formatDateLongue, formatRelative, initials } from "@/lib/format";
import {
  ETUDE_STATUTS,
  MESSAGE_STATUTS,
  TYPE_CLIENT_LABELS,
  TYPE_PROJET_LABELS,
} from "@/lib/statuts";
import { ETAT_STOCK, etatStock, lignesStock } from "@/lib/stock";
import { produits } from "@/mocks/equipements";
import { devisPanier } from "@/mocks/devisPanier";
import { etudes } from "@/mocks/etudes";
import { MAINTENANT } from "@/mocks/maintenant";
import { lireResumeMessages } from "@/lib/donnees/messages";
import type { TypeProjet } from "@/types";
import { verifierSession } from "@/lib/session";

/*
  Tableau de bord : vue d'ensemble.
  Les messages viennent de la base ; le reste (études, devis panier, stock) est
  encore calculé à partir des données fictives.
*/

export default async function DashboardPage() {
  // Données de démo (pas encore dans la base) : contrôle de session ici.
  // Il passera dans src/lib/donnees/ avec le back-end de cette page.
  await verifierSession();

  /* ---------- 1. Chiffres clés ---------- */
  const etudesATraiter = etudes.filter((e) => e.statut === "nouveau").length;

  const etudesCeMois = etudes.filter((e) => {
    const d = new Date(e.dateCreation);
    return (
      d.getMonth() === MAINTENANT.getMonth() &&
      d.getFullYear() === MAINTENANT.getFullYear()
    );
  }).length;

  // Messages (lus dans la base) : nombre de non lus, ceux en retard (+48h), les 5 derniers.
  // « En retard » ne compte que les NON LUS : c'est ce qu'affiche la carte « Messages non lus ».
  const resumeMessages = await lireResumeMessages();
  // Heure réelle pour les messages (les données fictives gardent leur date fixe MAINTENANT)
  const maintenant = new Date();

  const devisEnAttente = devisPanier.filter(
    (d) => d.statut === "nouvelle",
  ).length;
  const produitsEnLigne = produits.filter(
    (p) => p.visibilite === "en_ligne",
  ).length;

  // Alertes stock : chaque modèle (ou produit sans modèle) en rupture ou sous le seuil
  const alertesStock = produits
    .flatMap((p) =>
      lignesStock(p).map((l) => ({
        produitId: p.id,
        nom: l.nom,
        stock: l.stock,
        seuil: p.seuilAlerte,
        etat: etatStock(l.stock, p.seuilAlerte),
      })),
    )
    .filter((a) => a.etat !== "ok")
    .sort((a, b) => a.stock - b.stock); // les ruptures (0) en premier

  /* ---------- 2. Répartition par type de projet ---------- */
  const types: TypeProjet[] = ["autorisation", "autoproduction", "pompage"];
  const repartition = types.map((type) => {
    const nombre = etudes.filter((e) => e.typeProjet === type).length;
    return {
      type,
      nombre,
      pourcentage: Math.round((nombre / etudes.length) * 100),
    };
  });
  const nbParticuliers = etudes.filter(
    (e) => e.typeClient === "physique",
  ).length;
  const nbEntreprises = etudes.length - nbParticuliers;

  /* ---------- 3. Dernières demandes (les 5 plus récentes) ---------- */
  const dernieresEtudes = [...etudes]
    .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
    .slice(0, 5);

  // Date du jour affichée en haut : « Dimanche 29 novembre 2026 »
  const dateDuJour = formatDateLongue(MAINTENANT);

  return (
    <>
      <PageHeader
        eyebrow={dateDuJour}
        title="Tableau de bord"
        description="Vue d'ensemble de l'activité Sun Solution (données fictives)."
        actions={
          <>
            {/* Raccourcis vers les formulaires d'ajout */}
            <Button href="/equipements/nouveau" variant="secondary" icon="plus">
              Ajouter un produit
            </Button>
            <Button href="/nouveautes/nouveau" variant="sun" icon="plus">
              Ajouter une nouveauté
            </Button>
          </>
        }
      />

      {/* ----- Chiffres clés ----- */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Études à traiter"
          value={etudesATraiter}
          icon="clipboard"
          accent="gold"
          trend={`${etudesCeMois} reçues ce mois-ci`}
        />
        <StatCard
          label="Messages non lus"
          value={resumeMessages.nonLus}
          icon="mail"
          accent="sky"
          trend={
            resumeMessages.nonLusEnRetard > 0
              ? `${resumeMessages.nonLusEnRetard} en retard (+48h)`
              : "Aucun retard"
          }
        />
        <StatCard
          label="Devis panier en attente"
          value={devisEnAttente}
          icon="cart"
          accent="terracotta"
          trend={`${devisPanier.length} demandes au total`}
        />
        <StatCard
          label="Produits en ligne"
          value={produitsEnLigne}
          icon="panel"
          trend={`${alertesStock.length} alerte${alertesStock.length > 1 ? "s" : ""} stock · ${produits.length} au catalogue`}
        />
      </div>

      {/* ----- Graphique + répartition ----- */}
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Demandes d'étude par mois"
            description="6 derniers mois, par type de projet — survolez une barre pour le détail"
          />
          <CardBody>
            <EtudesParMoisChart etudes={etudes} maintenant={MAINTENANT} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Répartition des études"
            description={`${etudes.length} demandes au total`}
          />
          <CardBody className="space-y-5">
            {/* Barres horizontales par type de projet */}
            {repartition.map((r) => (
              <div key={r.type}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-(--ink)">
                    {TYPE_PROJET_LABELS[r.type]}
                  </span>
                  <span className="font-semibold text-(--ink)">
                    {r.nombre}{" "}
                    <span className="font-normal text-(--slate)">
                      · {r.pourcentage} %
                    </span>
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-(--cream-2)">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${r.pourcentage}%`,
                      backgroundColor: COULEURS_PROJET[r.type],
                    }}
                  />
                </div>
              </div>
            ))}

            {/* Type de client */}
            <div className="grid grid-cols-2 gap-3 border-t border-(--line) pt-5">
              <div className="rounded-xl bg-(--sage) p-3">
                <p className="text-xl font-bold text-(--forest)">
                  {nbParticuliers}
                </p>
                <p className="text-xs text-(--slate)">
                  {TYPE_CLIENT_LABELS.physique}
                </p>
              </div>
              <div className="rounded-xl bg-(--cream-2) p-3">
                <p className="text-xl font-bold text-(--ink)">
                  {nbEntreprises}
                </p>
                <p className="text-xs text-(--slate)">
                  {TYPE_CLIENT_LABELS.morale}
                </p>
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* ----- Dernières demandes ----- */}
      {/* grid-cols-1 : sur mobile, empêche les textes longs (tronqués) d'élargir la colonne */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Dernières demandes d'étude"
            actions={
              <Button
                href="/etudes"
                variant="ghost"
                size="sm"
                iconRight="chevron-right"
              >
                Voir tout
              </Button>
            }
          />
          <ul>
            {dernieresEtudes.map((e) => (
              <li
                key={e.id}
                className="border-b border-(--line) last:border-b-0"
              >
                {/* Toute la ligne est cliquable : ouvre la fiche de l'étude */}
                <Link
                  href={`/etudes/${e.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-(--sage)/60"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--sage) text-xs font-bold text-(--forest)">
                    {initials(e.nom)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-(--ink)">
                      {e.nom}
                    </p>
                    <p className="truncate text-xs text-(--slate)">
                      {e.reference} · {TYPE_PROJET_LABELS[e.typeProjet]} ·{" "}
                      {e.adresse}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge statut={ETUDE_STATUTS[e.statut]} />
                    <span className="text-[11px] text-(--slate)">
                      {formatRelative(e.dateCreation, MAINTENANT)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader
            title="Derniers messages de contact"
            description="Engagement : réponse sous 48h ouvrées"
            actions={
              <Button
                href="/messages"
                variant="ghost"
                size="sm"
                iconRight="chevron-right"
              >
                Voir tout
              </Button>
            }
          />
          <ul>
            {resumeMessages.derniers.map((m) => {
              // Les messages en attente de réponse (non lus ou lus) affichent le temps restant
              const attenteReponse = m.statut === "non_lu" || m.statut === "lu";
              const delai = attenteReponse
                ? delaiReponse(m.dateCreation, maintenant)
                : null;
              return (
                <li
                  key={m.id}
                  className="border-b border-(--line) last:border-b-0"
                >
                  <Link
                    href={`/messages/${m.id}`}
                    className="flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-(--sage)/60"
                  >
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--info-bg) text-xs font-bold text-(--forest-soft)">
                      {initials(m.nom)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold text-(--ink)">
                        {m.nom}
                        {m.statut === "non_lu" && (
                          <span className="h-1.5 w-1.5 rounded-full bg-(--gold)" />
                        )}
                      </p>
                      <p className="truncate text-xs text-(--slate)">
                        {m.message}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {delai ? (
                        <Badge tone={delai.tone} dot>
                          {delai.label}
                        </Badge>
                      ) : (
                        <StatusBadge statut={MESSAGE_STATUTS[m.statut]} />
                      )}
                      <span className="text-[11px] text-(--slate)">
                        {formatRelative(m.dateCreation, maintenant)}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {/* ----- Alertes stock (modèles en rupture ou sous le seuil) ----- */}
      <Card className="mt-6">
        <CardHeader
          title="Alertes stock"
          description="Modèles en rupture, au seuil d'alerte ou en dessous — à commander auprès des fournisseurs"
          actions={
            // La page Stock montre tous les modèles, les alertes en premier
            <Button href="/stock" variant="ghost" size="sm" iconRight="chevron-right">
              Voir la page Stock
            </Button>
          }
        />
        {alertesStock.length === 0 ? (
          <CardBody>
            <p className="text-sm text-(--slate)">
              Aucune alerte : tous les modèles sont au-dessus du seuil.
            </p>
          </CardBody>
        ) : (
          <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
            {alertesStock.map((a) => (
              <li key={a.nom} className="border-b border-(--line) sm:border-r">
                <Link
                  href={`/equipements/${a.produitId}`}
                  className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-(--sage)/60"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-(--ink)">
                      {a.nom}
                    </p>
                    <p className="text-xs text-(--slate)">
                      {a.stock} pièce{a.stock > 1 ? "s" : ""} · seuil {a.seuil}
                    </p>
                  </div>
                  <Badge tone={ETAT_STOCK[a.etat].tone} dot>
                    {ETAT_STOCK[a.etat].label}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
