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
import { lireResumeDevisPanier } from "@/lib/donnees/devisPanier";
import { lireResumeEtudes } from "@/lib/donnees/etudes";
import { lireResumeMessages } from "@/lib/donnees/messages";
import type { TypeProjet } from "@/types";
import { verifierSession } from "@/lib/session";

/*
  Tableau de bord : vue d'ensemble.
  Les études, les devis panier et les messages viennent de la base ;
  les produits et le stock sont encore calculés à partir des données fictives.
*/

export default async function DashboardPage() {
  // Produits et stock encore fictifs (pas encore lus dans src/lib/donnees/) : contrôle de session ici.
  await verifierSession();

  /* ---------- 1. Chiffres clés ---------- */
  // Lus dans la base, en même temps :
  // - études : à traiter, reçues ce mois-ci, répartitions, 5 dernières, données du graphique ;
  // - messages : non lus, ceux en retard (+48h, NON LUS seulement), 5 derniers ;
  // - devis panier : demandes « Nouvelle » et total.
  const [resumeEtudes, resumeMessages, resumeDevisPanier] = await Promise.all([
    lireResumeEtudes(),
    lireResumeMessages(),
    lireResumeDevisPanier(),
  ]);
  const maintenant = new Date(); // heure réelle (« il y a 3 h », délais, date du jour)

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
    const nombre = resumeEtudes.parType[type];
    return {
      type,
      nombre,
      // Pas de division par zéro quand la base ne contient encore aucune étude
      pourcentage: resumeEtudes.total > 0 ? Math.round((nombre / resumeEtudes.total) * 100) : 0,
    };
  });

  // Date du jour affichée en haut : « Mercredi 30 décembre 2026 »
  const dateDuJour = formatDateLongue(maintenant);

  return (
    <>
      <PageHeader
        eyebrow={dateDuJour}
        title="Tableau de bord"
        description="Vue d'ensemble de l'activité Sun Solution (produits et stock : données fictives)."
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
          value={resumeEtudes.aTraiter}
          icon="clipboard"
          accent="gold"
          trend={`${resumeEtudes.ceMois} reçue${resumeEtudes.ceMois > 1 ? "s" : ""} ce mois-ci`}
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
          value={resumeDevisPanier.enAttente}
          icon="cart"
          accent="terracotta"
          trend={`${resumeDevisPanier.total} demande${resumeDevisPanier.total > 1 ? "s" : ""} au total`}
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
            <EtudesParMoisChart etudes={resumeEtudes.pourGraphique} maintenant={maintenant} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Répartition des études"
            description={`${resumeEtudes.total} demande${resumeEtudes.total > 1 ? "s" : ""} au total`}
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
                  {resumeEtudes.particuliers}
                </p>
                <p className="text-xs text-(--slate)">
                  {TYPE_CLIENT_LABELS.physique}
                </p>
              </div>
              <div className="rounded-xl bg-(--cream-2) p-3">
                <p className="text-xl font-bold text-(--ink)">
                  {resumeEtudes.entreprises}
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
            {resumeEtudes.dernieres.map((e) => (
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
                      {formatRelative(e.dateCreation, maintenant)}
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
