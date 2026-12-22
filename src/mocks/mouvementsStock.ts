import type { MouvementStock } from "@/types";

/*
  Mouvements de stock fictifs (page Stock).
  - réception : livraison d'un fournisseur (+), avec le n° du bon de livraison (BL-…) ;
  - sortie    : commande client livrée (−), avec la référence du devis (DP-…) ;
  - correction : écart constaté à l'inventaire (+ ou −), avec le motif.
    Format du motif, comme dans la fenêtre « Correction d'inventaire » : « Motif : précision ».
*/

export const mouvementsStock: MouvementStock[] = [
  {
    id: "m-1",
    date: "2026-10-05T09:30:00+01:00",
    produitId: "jonsol-550",
    modele: "JONSOL 550 Wc",
    type: "reception",
    quantite: 30,
    reference: "BL-2026-087",
    motif: "Jonsol Tunisie",
  },
  {
    id: "m-2",
    date: "2026-10-12T10:15:00+01:00",
    produitId: "huawei-sun2000-2-4-6",
    modele: "Huawei SUN2000 (4 kW)",
    type: "reception",
    quantite: 20,
    reference: "BL-2026-094",
    motif: "Huawei Tunisie",
  },
  {
    id: "m-3",
    date: "2026-10-20T14:00:00+01:00",
    produitId: "gd100-pv-2-50",
    modele: "INVT GD100-PV (10 HP)",
    type: "reception",
    quantite: 10,
    reference: "BL-2026-101",
    motif: "INVT Afrique du Nord",
  },
  {
    id: "m-4",
    date: "2026-11-04T11:00:00+01:00",
    produitId: "jonsol-550",
    modele: "JONSOL 550 Wc",
    type: "sortie",
    quantite: -20,
    reference: "DP-2026-002",
    motif: "Électricité Générale Mrad",
  },
  {
    id: "m-5",
    date: "2026-11-04T11:00:00+01:00",
    produitId: "com-100e",
    modele: "COM 100E (Boîtier de communication)",
    type: "sortie",
    quantite: -1,
    reference: "DP-2026-002",
    motif: "Électricité Générale Mrad",
  },
  {
    id: "m-6",
    date: "2026-11-08T16:20:00+01:00",
    produitId: "huawei-sun2000-2-4-6",
    modele: "Huawei SUN2000 (4.6 kW)",
    type: "correction",
    quantite: -1,
    motif: "Pièce endommagée : carton abîmé au dépôt",
  },
  {
    id: "m-7",
    date: "2026-11-15T09:45:00+01:00",
    produitId: "huawei-luna2000",
    modele: "Huawei LUNA2000 (10 kW)",
    type: "reception",
    quantite: 8,
    reference: "BL-2026-112",
    motif: "Huawei Tunisie",
  },
  {
    id: "m-8",
    date: "2026-11-20T10:30:00+01:00",
    produitId: "huawei-sun2000-30-40",
    modele: "Huawei SUN2000 (40 kW)",
    type: "reception",
    quantite: 6,
    reference: "BL-2026-118",
    motif: "Huawei Tunisie",
  },
  {
    id: "m-9",
    date: "2026-11-22T17:00:00+01:00",
    produitId: "gd100-pv-2-50",
    modele: "INVT GD100-PV (45 HP)",
    type: "correction",
    quantite: -2,
    motif: "Inventaire (écart constaté)",
  },
  {
    id: "m-10",
    date: "2026-11-26T08:50:00+01:00",
    produitId: "sungrow-emu-200a",
    modele: "EMU 200A (Energy Management Unit)",
    type: "reception",
    quantite: 5,
    reference: "BL-2026-121",
    motif: "Sungrow",
  },
  {
    id: "m-11",
    date: "2026-11-27T15:10:00+01:00",
    produitId: "jonsol-550",
    modele: "JONSOL 550 Wc",
    type: "correction",
    quantite: 2,
    motif: "Pièces retrouvées : 2 modules au fond du dépôt",
  },
];
