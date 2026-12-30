import type { Message } from "@/types";

/* Messages fictifs du formulaire de contact. */

// Réponses déjà envoyées depuis l'admin (par identifiant de message)
const REPONSES: Record<string, Message["reponses"]> = {
  "8": [
    {
      id: "r1",
      texte:
        "Bonjour Madame Dridi,\n\nMerci pour votre retour ! Pour suivre votre production, téléchargez l'application FusionSolar de Huawei et connectez-vous avec l'identifiant remis lors de la mise en service.\n\nCordialement,\nL'équipe Sun Solution",
      auteur: "L'équipe Sun Solution",
      date: "2026-11-20T14:30:00+01:00",
    },
  ],
  "7": [
    {
      id: "r1",
      texte:
        "Bonjour Monsieur Rezgui,\n\nLe délai moyen pour l'accord de la STEG est de 3 à 6 semaines. Nous prenons en charge l'ensemble des démarches.\n\nCordialement,\nL'équipe Sun Solution",
      auteur: "L'équipe Sun Solution",
      date: "2026-11-15T10:05:00+01:00",
    },
  ],
};

// Les messages sont écrits sans le champ « reponses », ajouté tout en bas
const saisies: Omit<Message, "reponses">[] = [
  { id: "12", nom: "Walid Chaabane", telephone: "+216 24 600 700", email: "walid.chaabane@gmail.com", adresse: "Bizerte", message: "Bonjour, je souhaite un devis pour l'installation de modules sur ma villa (facture STEG d'environ 250 DT par bimestre). Merci.", statut: "non_lu", dateCreation: "2026-11-29T08:40:00+01:00" },
  { id: "11", nom: "Sonia Mansour", telephone: "+216 93 210 987", email: "sonia.mansour@yahoo.fr", adresse: "Hammamet", message: "Est-ce que vous proposez des batteries pour stocker l'énergie la nuit ? Je suis intéressée par la LUNA2000.", statut: "non_lu", dateCreation: "2026-11-28T07:55:00+01:00" },
  { id: "10", nom: "Riadh Ferchichi", telephone: "+216 58 404 303", email: "riadh.f@gmail.com", adresse: "Béja", message: "J'ai un puits de 60 m pour irriguer mes oliviers. Quel variateur solaire me conseillez-vous ?", statut: "non_lu", dateCreation: "2026-11-26T18:30:00+01:00" },
  { id: "9", nom: "Café Le Jasmin", telephone: "+216 71 456 222", email: "lejasmin.cafe@gmail.com", adresse: "Tunis", message: "Bonjour, nous voulons réduire notre facture d'électricité. Pouvez-vous passer faire une visite ?", statut: "lu", dateCreation: "2026-11-25T12:10:00+01:00" },
  { id: "8", nom: "Hela Dridi", telephone: "+216 26 111 999", email: "hela.dridi@gmail.com", adresse: "Ariana", message: "Merci pour l'installation, tout fonctionne parfaitement. Comment suivre la production sur l'application ?", statut: "traite", dateCreation: "2026-11-20T09:00:00+01:00" },
  { id: "7", nom: "Bilel Rezgui", telephone: "+216 99 321 654", email: "bilel.rezgui@gmail.com", adresse: "Kasserine", message: "Quels sont les délais pour obtenir l'autorisation STEG ?", statut: "traite", dateCreation: "2026-11-14T16:45:00+01:00" },
  { id: "6", nom: "Asma Ben Youssef", telephone: "+216 20 765 432", email: "asma.by@gmail.com", adresse: "Sousse", message: "Bonjour, avez-vous des facilités de paiement ?", statut: "traite", dateCreation: "2026-11-08T10:20:00+01:00" },
  { id: "5", nom: "Lotfi Karoui", telephone: "+216 53 888 111", email: "lotfi.karoui@gmail.com", adresse: "Gabès", message: "Je voudrais connaître le prix des modules JONSOL 550 W.", statut: "archive", dateCreation: "2026-10-30T14:00:00+01:00" },
  { id: "4", nom: "Mariem Sassi", telephone: "+216 27 222 333", email: "mariem.sassi@gmail.com", adresse: "Nabeul", message: "Pouvez-vous m'envoyer la fiche technique de l'onduleur SUN2000-5KTL ?", statut: "traite", dateCreation: "2026-10-22T11:30:00+01:00" },
  { id: "3", nom: "Atelier Menuiserie Chebbi", telephone: "+216 72 909 808", email: "chebbi.menuiserie@gmail.com", adresse: "Bizerte", message: "Nous avons un compteur moyenne tension, est-ce que vous intervenez pour ce type d'installation ?", statut: "archive", dateCreation: "2026-10-10T08:15:00+01:00" },
  { id: "2", nom: "Fatma Hadded", telephone: "+216 92 444 555", email: "fatma.hadded@gmail.com", adresse: "Médenine", message: "Bonjour, je souhaite être recontactée pour une étude.", statut: "traite", dateCreation: "2026-09-29T17:40:00+01:00" },
  { id: "1", nom: "Omar Zouari", telephone: "+216 51 666 777", email: "omar.zouari@gmail.com", adresse: "Sfax", message: "Est-ce que l'installation est garantie ? Combien d'années ?", statut: "archive", dateCreation: "2026-09-15T13:00:00+01:00" },
];

export const messages: Message[] = saisies.map((m) => ({ ...m, reponses: REPONSES[m.id] ?? [] }));
