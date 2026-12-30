import type { DevisPanier } from "@/types";

/* Demandes de devis fictives envoyées depuis le panier du site.
   Comme sur le site, chaque ligne contient le nom d'un modèle précis (ou du produit s'il n'a pas de modèle). */

/* Prix unitaires HT (en DT) des devis déjà envoyés, pour la démo.
   Une demande « Nouvelle » n'a pas encore de devis : ses prix restent à 0, à saisir. */
export const PRIX_DEMO: Record<string, number> = {
  "JONSOL 550 Wc": 420,
  "Huawei SUN2000 (4 kW)": 3500,
  "Huawei SUN2000 (8 kW)": 5900,
  "Huawei SUN2000 (20 kW)": 11800,
  "Huawei LUNA2000 (10 kW)": 14500,
  "INVT GD100-PV (10 HP)": 2800,
  "EMU 200A (Energy Management Unit)": 950,
  "COM 100E (Boîtier de communication)": 650,
};

export const devisPanier: DevisPanier[] = [
  {
    id: "6",
    reference: "DP-2026-006",
    nom: "Hichem Belhadj",
    telephone: "+216 25 147 258",
    email: "hichem.belhadj@gmail.com",
    reception: "livraison",
    adresse: "Ben Arous",
    lignes: [
      { produit: "JONSOL 550 Wc", quantite: 8 },
      { produit: "Huawei SUN2000 (4 kW)", quantite: 1 },
    ],
    message:
      "Bonjour, c'est pour une maison avec toiture en béton. La pose est-elle comprise ?",
    statut: "nouvelle",
    dateCreation: "2026-11-28T17:05:00+01:00",
  },
  {
    id: "5",
    reference: "DP-2026-005",
    nom: "Société BatiPro",
    telephone: "+216 71 852 963",
    email: "achats@batipro.tn",
    reception: "livraison",
    adresse: "Tunis",
    lignes: [
      { produit: "Huawei SUN2000 (20 kW)", quantite: 2 },
      { produit: "EMU 200A (Energy Management Unit)", quantite: 1 },
    ],
    message:
      "Merci de nous envoyer un devis avec livraison sur chantier à Tunis (Lac 2).",
    statut: "nouvelle",
    dateCreation: "2026-11-27T10:20:00+01:00",
  },
  {
    id: "4",
    reference: "DP-2026-004",
    nom: "Anis Toumi",
    telephone: "+216 98 753 159",
    email: "anis.toumi@gmail.com",
    reception: "livraison",
    adresse: "Kairouan",
    lignes: [{ produit: "INVT GD100-PV (10 HP)", quantite: 1 }],
    statut: "devis_envoye",
    dateCreation: "2026-11-21T09:45:00+01:00",
  },
  {
    id: "3",
    reference: "DP-2026-003",
    nom: "Rim Ayari",
    telephone: "+216 22 951 357",
    email: "rim.ayari@gmail.com",
    reception: "livraison",
    adresse: "Sousse",
    lignes: [{ produit: "Huawei LUNA2000 (10 kW)", quantite: 1 }],
    statut: "confirmee",
    dateCreation: "2026-11-12T15:30:00+01:00",
  },
  {
    id: "2",
    reference: "DP-2026-002",
    nom: "Électricité Générale Mrad",
    telephone: "+216 73 369 147",
    email: "eg.mrad@gmail.com",
    reception: "livraison",
    adresse: "Monastir",
    lignes: [
      { produit: "JONSOL 550 Wc", quantite: 20 },
      { produit: "COM 100E (Boîtier de communication)", quantite: 1 },
    ],
    statut: "livree",
    dateCreation: "2026-10-30T11:00:00+01:00",
  },
  {
    id: "1",
    reference: "DP-2026-001",
    nom: "Kamel Nasri",
    telephone: "+216 55 258 369",
    email: "kamel.nasri@gmail.com",
    reception: "livraison",
    adresse: "Nabeul",
    lignes: [{ produit: "Huawei SUN2000 (8 kW)", quantite: 1 }],
    statut: "annulee",
    dateCreation: "2026-10-18T14:10:00+01:00",
  },
];
