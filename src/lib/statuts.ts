import type {
  DevisPanierStatut,
  EtudeStatut,
  MessageStatut,
  PublicationStatut,
  Reception,
  Tone,
  TypeClient,
  TypeProjet,
} from "@/types";

export interface StatutInfo {
  label: string;
  tone: Tone;
}

// ⚠️ L'ordre des lignes compte : il sert au tri par statut dans les listes
export const ETUDE_STATUTS: Record<EtudeStatut, StatutInfo> = {
  nouveau: { label: "Nouveau", tone: "gold" },
  contacte: { label: "Contacté", tone: "info" },
  visite_planifiee: { label: "Visite planifiée", tone: "info" },
  etude_envoyee: { label: "Étude chiffrée envoyée", tone: "forest" },
  demarches: { label: "Démarches admin.", tone: "forest" },
  installation: { label: "Installation", tone: "forest" },
  mise_en_service: { label: "Mise en service", tone: "success" },
  gagne: { label: "Gagné", tone: "success" },
  perdu: { label: "Perdu", tone: "danger" },
};

/** Ordre des étapes de la procédure (affiché dans la fiche d'une étude).
    « Perdu » n'en fait pas partie : c'est une sortie possible à tout moment. */
export const ORDRE_PROCEDURE: EtudeStatut[] = [
  "nouveau",
  "contacte",
  "visite_planifiee",
  "etude_envoyee",
  "demarches",
  "installation",
  "mise_en_service",
  "gagne",
];

export const MESSAGE_STATUTS: Record<MessageStatut, StatutInfo> = {
  non_lu: { label: "Non lu", tone: "gold" },
  lu: { label: "Lu", tone: "info" },
  traite: { label: "Traité", tone: "success" },
  archive: { label: "Archivé", tone: "neutral" },
};

// ⚠️ L'ordre des lignes compte : il sert au tri par statut dans les listes
export const DEVIS_PANIER_STATUTS: Record<DevisPanierStatut, StatutInfo> = {
  nouvelle: { label: "Nouvelle", tone: "gold" },
  devis_envoye: { label: "Devis envoyé", tone: "info" },
  confirmee: { label: "Confirmée", tone: "forest" },
  livree: { label: "Livrée", tone: "success" },
  annulee: { label: "Annulée", tone: "danger" },
};

// Mode de réception d'une demande panier
export const RECEPTIONS: Record<Reception, string> = {
  livraison: "Livraison",
  retrait: "Retrait en atelier",
};

/** Ce qu'on affiche à la place de l'adresse : l'adresse de livraison, ou « Retrait en atelier ». */
export function texteReception(d: { reception: Reception; adresse?: string }) {
  return d.reception === "retrait" ? RECEPTIONS.retrait : (d.adresse ?? "");
}

export const PUBLICATION_STATUTS: Record<PublicationStatut, StatutInfo> = {
  brouillon: { label: "Brouillon", tone: "neutral" },
  publie: { label: "Publié", tone: "success" },
};

// Les mêmes statuts au féminin, pour les nouveautés (« une nouveauté publiée »)
export const NOUVEAUTE_STATUTS: Record<PublicationStatut, StatutInfo> = {
  brouillon: { label: "Brouillon", tone: "neutral" },
  publie: { label: "Publiée", tone: "success" },
};

/* ---------- Libellés des types (formulaire /etude du site) ---------- */

export const TYPE_PROJET_LABELS: Record<TypeProjet, string> = {
  autorisation: "Autorisation",
  autoproduction: "Autoproduction",
  pompage: "Pompage",
};

export const TYPE_CLIENT_LABELS: Record<TypeClient, string> = {
  physique: "Personne physique",
  morale: "Raison sociale",
};
