"use client";

import Image from "next/image";
import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ResultatAction } from "@/actions/equipements";
import Button, { IconButton } from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import Modal from "@/components/ui/Modal";
import NumberInput from "@/components/ui/NumberInput";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatDateTime, formatPrice } from "@/lib/format";
import { etatStock, infoStockDesignation } from "@/lib/stock";
import { type LigneDevisEnvoyee, verifierDevis } from "@/lib/validationDevis";
import type { LigneDevis, ProduitDevis, ReglagesDevis } from "@/types";

/*
  Préparation d'un devis : lignes (désignation, quantité, prix unitaire HT),
  calcul automatique des totaux, puis aperçu imprimable.
  Réutilisé pour les études et les devis du panier.
  - « Enregistrer » appelle la fonction reçue en paramètre (Server Action pour les études) ;
    sans elle (devis panier, en attendant la partie 2), il affiche seulement une notification.
  - Suggestions et remarques de stock : produits reçus en paramètre (lus dans la base pour les études).
*/

type Client = {
  nom: string;
  adresse: string;
  telephone: string;
  email: string;
};

// Prestations proposées en plus des produits dans le champ « Désignation »
const PRESTATIONS = [
  "Structure aluminium + câblage",
  "Installation et mise en service",
  "Démarches administratives STEG",
];

// « Empreinte » du devis (taux + lignes, sans les identifiants) : si elle diffère de celle
// du dernier enregistrement, il y a des modifications non enregistrées.
function empreinte(lignes: LigneDevis[], tauxTva: number) {
  return JSON.stringify([tauxTva, lignes.map((l) => [l.designation, l.quantite, l.prixUnitaire])]);
}

let compteur = 0; // pour donner un identifiant unique aux nouvelles lignes

export default function DevisEditor({
  lignesInitiales,
  tauxTvaInitial,
  client,
  numero,
  date,
  reglages,
  produits,
  enregistrer,
  dernierEnregistrement,
  lectureSeule = false,
}: {
  lignesInitiales: LigneDevis[];
  tauxTvaInitial?: number; // taux du devis enregistré ; sinon, celui des Paramètres
  client: Client;
  numero: string; // numéro affiché sur le devis
  date: string; // date affichée sur le devis (date ISO)
  reglages: ReglagesDevis; // coordonnées et réglages des devis (page Paramètres, lus dans la base)
  produits: ProduitDevis[]; // catalogue : suggestions et remarques de stock
  // Enregistrement (Server Action). Absent : « Enregistrer » affiche seulement une notification (démo).
  enregistrer?: (lignes: LigneDevisEnvoyee[], tauxTva: number) => Promise<ResultatAction>;
  dernierEnregistrement?: { date: string; par: string | null }; // affiché sous le devis
  lectureSeule?: boolean; // devis verrouillé (commande confirmée ou terminée) : on peut seulement le consulter
}) {
  const toast = useToast();
  const [lignes, setLignes] = useState(lignesInitiales);
  const [tauxTva, setTauxTva] = useState(tauxTvaInitial ?? reglages.devis.tauxTva);
  const [apercuOuvert, setApercuOuvert] = useState(false);
  const [erreur, setErreur] = useState(""); // message si le devis est incomplet
  const [enCours, setEnCours] = useState(false); // enregistrement en cours : bouton grisé

  // Empreinte du devis tel qu'il est enregistré (au chargement, puis après chaque enregistrement)
  const [empreinteEnregistree, setEmpreinteEnregistree] = useState(() =>
    empreinte(lignesInitiales, tauxTvaInitial ?? reglages.devis.tauxTva),
  );
  const modifie = !lectureSeule && empreinte(lignes, tauxTva) !== empreinteEnregistree;

  // Modifications non enregistrées : le navigateur demande confirmation
  // si on ferme ou recharge l'onglet (pas pour les liens internes de l'admin).
  useEffect(() => {
    if (!modifie) return;
    function avertir(e: BeforeUnloadEvent) {
      e.preventDefault(); // affiche « Quitter le site ? Les modifications ne seront peut-être pas enregistrées »
    }
    window.addEventListener("beforeunload", avertir);
    return () => window.removeEventListener("beforeunload", avertir);
  }, [modifie]);

  // Suggestions du champ « Désignation » : chaque produit, chacun de ses modèles
  // (pour chiffrer un modèle précis), puis les prestations
  const suggestions = [
    ...produits.flatMap((p) => [p.nom, ...p.modeles.map((m) => m.nom).filter((nom) => nom !== p.nom)]),
    ...PRESTATIONS,
  ];

  /* ---------- Calcul des totaux ---------- */
  const totalHT = lignes.reduce(
    (somme, l) => somme + l.quantite * l.prixUnitaire,
    0,
  );
  const montantTva = (totalHT * tauxTva) / 100;
  const totalTTC = totalHT + montantTva;

  /* ---------- Modification des lignes ---------- */
  function ajouterLigne() {
    compteur++;
    setLignes([
      ...lignes,
      {
        id: `nouvelle-${compteur}`,
        designation: "",
        quantite: 1,
        prixUnitaire: 0,
      },
    ]);
  }

  function supprimerLigne(id: string) {
    setLignes(lignes.filter((l) => l.id !== id));
    setErreur(""); // la ligne fautive a peut-être été supprimée
  }

  // Met à jour un seul champ d'une ligne (ex. : la quantité)
  function modifierLigne(
    id: string,
    champ: keyof LigneDevis,
    valeur: string | number,
  ) {
    setLignes(lignes.map((l) => (l.id === id ? { ...l, [champ]: valeur } : l)));
    setErreur(""); // on efface le message dès qu'on corrige une ligne
  }

  /* ---------- Enregistrement ---------- */
  async function enregistrerDevis() {
    // Lignes envoyées au serveur : sans les identifiants (il recrée toutes les lignes)
    const aEnvoyer = lignes.map((l) => ({
      designation: l.designation,
      quantite: l.quantite,
      prixUnitaire: l.prixUnitaire,
    }));

    // Mêmes règles que le serveur (src/lib/validationDevis.ts), pour un message immédiat
    const probleme = verifierDevis(aEnvoyer, tauxTva);
    setErreur(probleme);
    if (probleme) {
      toast("Le devis est incomplet", "error");
      return;
    }

    // Pas de fonction d'enregistrement (devis panier, en attendant la partie 2) : démo
    if (!enregistrer) {
      setEmpreinteEnregistree(empreinte(lignes, tauxTva));
      toast("Devis enregistré (démo)");
      return;
    }

    setEnCours(true);
    let resultat: ResultatAction;
    try {
      resultat = await enregistrer(aEnvoyer, tauxTva);
    } catch {
      resultat = { ok: false, erreur: "Le serveur ne répond pas. Vérifiez votre connexion." };
    }
    setEnCours(false);

    // Échec : les lignes restent à l'écran, l'admin peut corriger ou réessayer
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }
    setEmpreinteEnregistree(empreinte(lignes, tauxTva));
    toast("Devis enregistré");
  }

  return (
    <div>
      {/* Suggestions pour le champ « Désignation » */}
      <datalist id="suggestions-devis">
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {lignes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-(--line) bg-(--cream) px-4 py-6 text-center text-sm text-(--slate)">
          Aucune ligne pour le moment. Ajoutez les produits et prestations à
          chiffrer.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-(--line) text-left text-xs uppercase tracking-wide text-(--slate)">
                <th className="py-2 pr-2 font-semibold">Désignation</th>
                <th className="w-20 px-2 py-2 font-semibold">Qté</th>
                <th className="w-32 px-2 py-2 font-semibold">Prix unit. HT</th>
                <th className="w-32 px-2 py-2 text-right font-semibold">
                  Total HT
                </th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => {
                // Remarque de stock (null pour une prestation comme « Installation »)
                // (pas de remarque sur un devis verrouillé : les pièces sont déjà réservées ou livrées)
                const remarque = lectureSeule ? null : messageStock(produits, l.designation, l.quantite);
                return (
                  // Fragment : une ligne de devis = la ligne des champs + (si besoin) la ligne de remarque
                  <Fragment key={l.id}>
                    <tr className={remarque ? "" : "border-b border-(--line)"}>
                      <td className="py-2 pr-2">
                        <input
                          list="suggestions-devis"
                          aria-label="Désignation"
                          value={l.designation}
                          onChange={(e) =>
                            modifierLigne(l.id, "designation", e.target.value)
                          }
                          placeholder="Produit ou prestation"
                          disabled={lectureSeule}
                          className="input-class py-2 disabled:bg-(--cream-2) disabled:text-(--ink)"
                        />
                      </td>
                      <td className="px-2 py-2">
                        {/* Quantité : nombre entier uniquement */}
                        <NumberInput
                          aria-label="Quantité"
                          value={l.quantite}
                          onChange={(n) => modifierLigne(l.id, "quantite", n)}
                          disabled={lectureSeule}
                          className="input-class py-2 disabled:bg-(--cream-2) disabled:text-(--ink)"
                        />
                      </td>
                      <td className="px-2 py-2">
                        {/* Prix : jusqu'à 3 décimales (millimes) */}
                        <NumberInput
                          aria-label="Prix unitaire HT"
                          value={l.prixUnitaire}
                          onChange={(n) => modifierLigne(l.id, "prixUnitaire", n)}
                          decimales={3}
                          placeholder="0,000"
                          disabled={lectureSeule}
                          className="input-class py-2 disabled:bg-(--cream-2) disabled:text-(--ink)"
                        />
                      </td>
                      <td className="px-2 py-2 text-right font-semibold whitespace-nowrap text-(--ink)">
                        {formatPrice(l.quantite * l.prixUnitaire)}
                      </td>
                      <td className="py-2 pl-1">
                        {/* Pas de suppression sur un devis verrouillé */}
                        {!lectureSeule && (
                          <IconButton
                            icon="trash"
                            label="Supprimer la ligne"
                            danger
                            onClick={() => supprimerLigne(l.id)}
                          />
                        )}
                      </td>
                    </tr>

                    {/* Remarque de stock : une seule cellule sur toute la largeur (colSpan = 5 colonnes) */}
                    {remarque && (
                      <tr className="border-b border-(--line)">
                        <td colSpan={5} className="pb-2.5">
                          <RemarqueStock message={remarque} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        {/* Devis verrouillé : pas d'ajout de ligne (un <span> vide garde les totaux à droite) */}
        {lectureSeule ? (
          <span />
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onClick={ajouterLigne}
          >
            Ajouter une ligne
          </Button>
        )}

        {/* Totaux */}
        <div className="w-full space-y-1.5 text-sm md:w-72">
          <p className="flex justify-between text-(--slate)">
            <span>Total HT</span>
            <span className="font-semibold text-(--ink)">
              {formatPrice(totalHT)}
            </span>
          </p>
          <p className="flex items-center justify-between text-(--slate)">
            <span className="flex items-center gap-2">
              TVA
              {/* Taux de TVA : jusqu'à 2 décimales (ex. 19, ou 13,5 si le taux change un jour) */}
              <NumberInput
                aria-label="Taux de TVA en %"
                value={tauxTva}
                onChange={setTauxTva}
                decimales={2}
                max={100} // un taux de TVA ne dépasse pas 100 %
                disabled={lectureSeule}
                className="w-14 rounded-md border border-(--line) bg-(--cream) px-2 py-0.5 text-center text-(--ink) outline-none focus:border-(--forest)"
              />
              %
            </span>
            <span className="font-semibold text-(--ink)">
              {formatPrice(montantTva)}
            </span>
          </p>
          <p className="flex justify-between border-t border-(--line) pt-2 text-base font-bold text-(--forest)">
            <span>Total TTC</span>
            <span>{formatPrice(totalTTC)}</span>
          </p>
        </div>
      </div>

      {/* Devis incomplet : ligne vide, quantité 0 ou prix à 0 */}
      {erreur && (
        <p role="alert" className="mt-4 flex items-center justify-end gap-1.5 text-xs font-medium text-(--terracotta)">
          <Icon name="alert" size={13} />
          {erreur}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-(--line) pt-4">
        {/* État de l'enregistrement, à gauche des boutons */}
        {!lectureSeule && (
          <p className="mr-auto text-xs text-(--slate)">
            {modifie ? (
              <span className="flex items-center gap-1.5 font-medium text-(--gold-deep)">
                <span className="h-1.5 w-1.5 rounded-full bg-(--gold)" />
                Modifications non enregistrées
              </span>
            ) : dernierEnregistrement ? (
              `Enregistré le ${formatDateTime(dernierEnregistrement.date)}${dernierEnregistrement.par ? ` par ${dernierEnregistrement.par}` : ""}`
            ) : enregistrer ? (
              "Devis pas encore enregistré"
            ) : null}
          </p>
        )}
        <Button
          variant="secondary"
          icon="eye"
          onClick={() => setApercuOuvert(true)}
          disabled={lignes.length === 0}
        >
          Aperçu du devis
        </Button>
        {!lectureSeule && (
          <Button
            variant="sun"
            icon="check"
            onClick={enregistrerDevis}
            disabled={enCours}
          >
            {enCours ? "Enregistrement…" : "Enregistrer le devis"}
          </Button>
        )}
      </div>

      {/* ----- Aperçu à l'écran ----- */}
      <Modal
        open={apercuOuvert}
        onClose={() => setApercuOuvert(false)}
        title="Aperçu du devis"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setApercuOuvert(false)}>
              Fermer
            </Button>
            <Button
              variant="primary"
              icon="download"
              onClick={() => window.print()}
            >
              Imprimer / PDF
            </Button>
          </>
        }
      >
        <DocumentDevis
          numero={numero}
          date={date}
          client={client}
          lignes={lignes}
          tauxTva={tauxTva}
          reglages={reglages}
        />
      </Modal>

      {/* ----- Copie pour l'impression -----
          Placée directement dans <body> (createPortal) : à l'impression,
          seule cette zone est imprimée (voir « Impression » dans globals.css). */}
      {apercuOuvert &&
        createPortal(
          <div className="zone-impression hidden p-8 print:block">
            <DocumentDevis
              numero={numero}
              date={date}
              client={client}
              lignes={lignes}
              tauxTva={tauxTva}
              reglages={reglages}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

/* Mise en page du devis (utilisée à l'écran et à l'impression). */
function DocumentDevis({
  numero,
  date,
  client,
  lignes,
  tauxTva,
  reglages,
}: {
  numero: string;
  date: string;
  client: Client;
  lignes: LigneDevis[];
  tauxTva: number;
  reglages: ReglagesDevis;
}) {
  const totalHT = lignes.reduce(
    (somme, l) => somme + l.quantite * l.prixUnitaire,
    0,
  );
  const montantTva = (totalHT * tauxTva) / 100;

  return (
    <div className="text-sm text-(--ink)">
      {/* En-tête : société + numéro */}
      <div className="flex items-start justify-between gap-4 border-b-2 border-(--forest) pb-4">
        <div className="flex items-center gap-3">
          <Image
            src="/images/logo.png"
            alt="Sun Solution"
            width={56}
            height={56}
          />
          <div className="text-xs leading-relaxed text-(--slate)">
            <p className="text-sm font-bold text-(--forest)">SUN SOLUTION</p>
            <p>{reglages.entreprise.adresse}</p>
            <p>
              {reglages.entreprise.telephone} · {reglages.entreprise.email}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-(--forest)">DEVIS</p>
          <p className="text-xs text-(--slate)">N° {numero}</p>
          <p className="text-xs text-(--slate)">
            Date : {formatDate(date)}
          </p>
        </div>
      </div>

      {/* Client */}
      <div className="my-5 rounded-xl bg-(--cream) p-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-(--slate)">
          Client
        </p>
        <p className="font-semibold">{client.nom}</p>
        <p className="text-xs text-(--slate)">{client.adresse}</p>
        <p className="text-xs text-(--slate)">
          {client.telephone} · {client.email}
        </p>
      </div>

      {/* Lignes : sur petit écran, le tableau défile horizontalement dans l'aperçu */}
      <div className="overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[480px] text-xs print:min-w-0">
          <thead>
            <tr className="bg-(--forest) text-left text-(--cream)">
              <th className="px-3 py-2 font-semibold">Désignation</th>
              <th className="px-3 py-2 text-right font-semibold">Qté</th>
              <th className="px-3 py-2 text-right font-semibold">P.U. HT</th>
              <th className="px-3 py-2 text-right font-semibold">Total HT</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.id} className="border-b border-(--line)">
                <td className="px-3 py-2">{l.designation || "—"}</td>
                <td className="px-3 py-2 text-right">{l.quantite}</td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {formatPrice(l.prixUnitaire)}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  {formatPrice(l.quantite * l.prixUnitaire)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Totaux */}
      <div className="mt-4 ml-auto w-full max-w-64 space-y-1 text-xs">
        <p className="flex justify-between">
          <span>Total HT</span>
          <span>{formatPrice(totalHT)}</span>
        </p>
        <p className="flex justify-between">
          {/* toLocaleString : « 13,5 % » avec une virgule */}
          <span>TVA ({tauxTva.toLocaleString("fr-FR")} %)</span>
          <span>{formatPrice(montantTva)}</span>
        </p>
        <p className="flex justify-between border-t border-(--ink) pt-1 text-sm font-bold text-(--forest)">
          <span>Total TTC</span>
          <span>{formatPrice(totalHT + montantTva)}</span>
        </p>
      </div>

      <p className="mt-8 text-[11px] text-(--slate)">
        {/* Validité et texte réglés dans Paramètres > Devis */}
        Devis valable {reglages.devis.validiteJours} jour{reglages.devis.validiteJours > 1 ? "s" : ""}. {reglages.devis.texteBasDePage}
      </p>
    </div>
  );
}

// Couleurs du texte et du point (vert, jaune-doré ou rouge), comme les pastilles de la page Équipements
const COULEURS = {
  success: { texte: "text-(--success)", point: "bg-(--success)" },
  gold: { texte: "text-(--gold-deep)", point: "bg-(--gold)" },
  danger: { texte: "text-(--terracotta)", point: "bg-(--terracotta)" },
};

type MessageStock = { couleur: keyof typeof COULEURS; texte: string };

/*
  Remarque de stock pour une ligne du devis, avec les mêmes couleurs que la page Équipements.
  - modèle précis (ou produit sans modèle) : En stock / Stock faible / Rupture / Stock insuffisant ;
  - produit qui a des modèles : on demande de choisir un modèle précis ;
  - prestation (ex. « Installation ») : null (pas de remarque).
*/
function messageStock(produits: ProduitDevis[], designation: string, quantite: number): MessageStock | null {
  const info = infoStockDesignation(produits, designation);
  if (info === null) return null;

  // Produit avec modèles : son stock total ne veut rien dire pour un devis
  if (info.type === "choisir") {
    return { couleur: "gold", texte: `Choisissez un modèle précis (${info.modeles.join(", ")})` };
  }

  const { stock, seuil } = info;
  const pieces = `${stock} pièce${stock > 1 ? "s" : ""}`;

  if (stock <= 0) return { couleur: "danger", texte: "Rupture : 0 pièce" };
  if (quantite > stock) {
    return { couleur: "danger", texte: `Stock insuffisant : ${pieces} pour ${quantite} demandée${quantite > 1 ? "s" : ""}` };
  }
  if (etatStock(stock, seuil) === "faible") return { couleur: "gold", texte: `Stock faible : ${pieces}` };
  return { couleur: "success", texte: `En stock : ${pieces}` };
}

// La remarque : un point de couleur suivi du texte
function RemarqueStock({ message }: { message: MessageStock }) {
  const couleur = COULEURS[message.couleur];
  return (
    <p className={`flex items-center gap-1.5 text-xs font-medium ${couleur.texte}`}>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${couleur.point}`} />
      {message.texte}
    </p>
  );
}
