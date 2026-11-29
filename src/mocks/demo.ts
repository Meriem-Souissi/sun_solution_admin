import type { EtudeStatut, VisibiliteStatut } from "@/types";

/* Données fictives utilisées par la page « Composants ».
   Les données complètes de chaque section arrivent avec leur étape. */

export interface DemoProduit {
  id: string;
  nom: string;
  categorie: string;
  marque: string;
  visibilite: VisibiliteStatut;
  topVente: boolean;
}

export const demoProduits: DemoProduit[] = [
  { id: "p1", nom: "JONSOL 550 W (Demi-cellules)", categorie: "Panneaux solaires", marque: "Jonsol", visibilite: "en_ligne", topVente: true },
  { id: "p2", nom: "Huawei SUN2000 (2-3-4-4.6)", categorie: "Onduleurs", marque: "Huawei", visibilite: "en_ligne", topVente: false },
  { id: "p3", nom: "Huawei SUN2000 (6-8-10)", categorie: "Onduleurs", marque: "Huawei", visibilite: "en_ligne", topVente: false },
  { id: "p4", nom: "Huawei SUN2000 (12~25)", categorie: "Onduleurs", marque: "Huawei", visibilite: "en_ligne", topVente: false },
  { id: "p5", nom: "Huawei SUN2000 (30-40)", categorie: "Onduleurs", marque: "Huawei", visibilite: "masque", topVente: false },
  { id: "p6", nom: "EMU 200A (Energy Management Unit)", categorie: "Gestion & Pilotage", marque: "Sungrow", visibilite: "en_ligne", topVente: false },
  { id: "p7", nom: "COM 100E", categorie: "Communication", marque: "Sungrow", visibilite: "en_ligne", topVente: false },
  { id: "p8", nom: "Huawei LUNA2000", categorie: "Stockage & Batteries", marque: "Huawei", visibilite: "en_ligne", topVente: false },
  { id: "p9", nom: "INVT GD100-PV (2~50 HP)", categorie: "Variateurs solaires", marque: "INVT", visibilite: "en_ligne", topVente: true },
];

export const demoEtudeStatuts: EtudeStatut[] = [
  "nouveau",
  "contacte",
  "visite_planifiee",
  "etude_envoyee",
  "demarches",
  "installation",
  "mise_en_service",
  "gagne",
  "perdu",
];
