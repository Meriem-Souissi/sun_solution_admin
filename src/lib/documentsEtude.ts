/* ------------------------------------------------------------------
   Documents joints à une demande d'étude (titre foncier, factures STEG, photos…).

   Ce sont des données personnelles : ils sont rangés en PRIVÉ sur Cloudinary
   (type « authenticated » : leur adresse ne fonctionne pas sans la clé secrète).
   Seul l'admin connecté peut les ouvrir, par la route /api/etudes/documents/[id].

   Contenu de ce fichier :
   1. verifierDocuments()   : vérifie les fichiers reçus du site public
   2. envoyerDocuments()    : les envoie sur Cloudinary (tout ou rien)
   3. supprimerDocuments()  : les supprime de Cloudinary
   4. telechargerDocument() : récupère un fichier pour l'afficher dans l'admin
------------------------------------------------------------------ */
import "server-only";
import { randomUUID } from "node:crypto";
import { cloudinary } from "./cloudinary";

const MO = 1024 * 1024;
const TAILLE_FICHIER_MAX = 5 * MO; // par fichier
export const TAILLE_TOTALE_MAX = 40 * MO; // pour tous les fichiers d'une demande
const DOSSIER = "sun-solution/etudes-documents"; // dossier privé sur Cloudinary

/**
 * Les champs de fichiers du formulaire /etude (mêmes noms que sur le site) :
 * la rubrique affichée dans la fiche, et le nombre maximum de fichiers.
 */
const CHAMPS_FICHIERS: Record<string, { rubrique: string; max: number }> = {
  aTitreFile: { rubrique: "Titre foncier", max: 5 },
  aStegFile: { rubrique: "Étude préliminaire de raccordement STEG", max: 5 },
  aAgriFile: { rubrique: "Accord du ministère de l'Agriculture", max: 5 },
  btCompteurFile: { rubrique: "Photo du compteur", max: 5 },
  btDisjoncteurFile: { rubrique: "Photo du disjoncteur", max: 5 },
  mtFacturesFiles: { rubrique: "Les 12 dernières factures", max: 24 }, // 12 factures, recto et verso
  mtCourbeFile: { rubrique: "Courbe de charge", max: 5 },
};

/** Les 3 formats acceptés, et le type envoyé au navigateur pour chacun. */
export type FormatDocument = "pdf" | "jpg" | "png";
export const TYPES_MIME: Record<FormatDocument, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
};

/** Un fichier reçu et vérifié, prêt à être envoyé sur Cloudinary. */
export type DocumentRecu = {
  rubrique: string; // ex. « Les 12 dernières factures »
  nom: string; // nom du fichier chez le client
  format: FormatDocument;
  contenu: Buffer;
};

/**
 * Le VRAI format d'un fichier, lu dans ses premiers octets (sa « signature »).
 * Le nom (.pdf) et le type annoncé par le navigateur peuvent mentir : le contenu, non.
 */
function formatDuContenu(contenu: Buffer): FormatDocument | null {
  if (contenu.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (contenu[0] === 0xff && contenu[1] === 0xd8 && contenu[2] === 0xff) return "jpg";
  if (contenu.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  return null;
}

/** Nom du fichier nettoyé : sans dossier ni caractère invisible, 150 caractères au plus. */
function nomPropre(nom: string, rubrique: string, format: FormatDocument) {
  const propre = (nom.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "") // caractères invisibles (retours à la ligne…)
    .trim()
    .slice(0, 150);
  return propre || `${rubrique}.${format}`;
}

/** Nom raccourci pour les messages d'erreur (affichés sous le champ, sur le site). */
function nomCourt(nom: string) {
  return nom.length > 40 ? `${nom.slice(0, 37)}…` : nom;
}

/**
 * 1. Vérifie les fichiers reçus, SEULEMENT dans les champs attendus pour ce projet
 *    (les fichiers d'un autre projet sont ignorés, comme les réponses).
 * Renvoie les documents valides, et les erreurs par champ (noms de champs du site).
 */
export async function verifierDocuments(
  formulaire: FormData,
  champsAttendus: string[],
): Promise<{ documents: DocumentRecu[]; erreurs: Record<string, string> }> {
  const documents: DocumentRecu[] = [];
  const erreurs: Record<string, string> = {};
  let total = 0;

  for (const champ of champsAttendus) {
    const { rubrique, max } = CHAMPS_FICHIERS[champ];
    // Seulement les vrais fichiers (un texte envoyé dans ce champ ne compte pas)
    const fichiers = formulaire.getAll(champ).filter((valeur): valeur is File => valeur instanceof File);

    if (fichiers.length === 0) {
      erreurs[champ] = "Ajoutez au moins un fichier.";
      continue;
    }
    if (fichiers.length > max) {
      erreurs[champ] = `${max} fichiers maximum.`;
      continue;
    }

    // Chaque fichier : pas vide, 5 Mo au plus, PDF/JPG/PNG d'après son contenu.
    // Au premier fichier refusé, on s'arrête : un seul message par champ.
    for (const fichier of fichiers) {
      if (fichier.size === 0) {
        erreurs[champ] = `« ${nomCourt(fichier.name)} » est vide.`;
        break;
      }
      if (fichier.size > TAILLE_FICHIER_MAX) {
        erreurs[champ] = `« ${nomCourt(fichier.name)} » dépasse 5 Mo.`;
        break;
      }
      const contenu = Buffer.from(await fichier.arrayBuffer());
      const format = formatDuContenu(contenu);
      if (!format) {
        erreurs[champ] = `« ${nomCourt(fichier.name)} » n'est pas un PDF, JPG ou PNG.`;
        break;
      }
      total += contenu.length;
      documents.push({ rubrique, nom: nomPropre(fichier.name, rubrique, format), format, contenu });
    }
  }

  // Le total de la demande (le message va sous le premier champ de fichiers)
  if (total > TAILLE_TOTALE_MAX && champsAttendus.length > 0) {
    erreurs[champsAttendus[0]] ??= "40 Mo maximum pour l'ensemble des fichiers.";
  }

  return { documents, erreurs };
}

/**
 * 2. Envoie les documents sur Cloudinary, en privé, tous en même temps.
 * Tout ou rien : si un envoi échoue, ceux qui ont réussi sont supprimés.
 * Renvoie les identifiants Cloudinary (dans le même ordre que les documents), ou null.
 */
export async function envoyerDocuments(documents: DocumentRecu[]): Promise<string[] | null> {
  const envois = await Promise.allSettled(
    documents.map((d) =>
      cloudinary.uploader.upload(`data:${TYPES_MIME[d.format]};base64,${d.contenu.toString("base64")}`, {
        resource_type: "raw", // fichier gardé tel quel (aucune transformation)
        type: "authenticated", // PRIVÉ : adresse inaccessible sans la clé secrète
        folder: DOSSIER,
        public_id: `${randomUUID()}.${d.format}`, // nom impossible à deviner
      }),
    ),
  );

  const reussis = envois.flatMap((e) => (e.status === "fulfilled" ? [e.value.public_id] : []));
  if (reussis.length === documents.length) return reussis;

  // Au moins un échec : on n'en garde aucun
  const echec = envois.find((e) => e.status === "rejected");
  console.error("Cloudinary : envoi des documents d'étude impossible :", echec?.reason);
  await supprimerDocuments(reussis);
  return null;
}

/**
 * 3. Supprime des documents de Cloudinary (envoi annulé, ou étude supprimée),
 *    tous en même temps (une étude peut en avoir une trentaine).
 * Un échec n'est PAS bloquant : le fichier reste simplement inutilisé (détail dans le terminal).
 */
export async function supprimerDocuments(publicIds: (string | null)[]) {
  const aSupprimer = publicIds.filter((publicId): publicId is string => Boolean(publicId)); // sans les fichiers fictifs de la démo
  const suppressions = await Promise.allSettled(
    aSupprimer.map((publicId) =>
      cloudinary.uploader.destroy(publicId, { resource_type: "raw", type: "authenticated", invalidate: true }),
    ),
  );
  suppressions.forEach((s, i) => {
    if (s.status === "rejected") {
      console.error(`Cloudinary : suppression impossible du document « ${aSupprimer[i]} » :`, s.reason);
    }
  });
}

/**
 * 4. Récupère un document sur Cloudinary, pour l'afficher dans l'admin.
 * Le lien signé n'est valable qu'une minute et ne sort jamais du serveur.
 * Renvoie la réponse de Cloudinary (le fichier), ou null.
 */
export async function telechargerDocument(publicId: string): Promise<Response | null> {
  const lien = cloudinary.utils.private_download_url(publicId, "", {
    resource_type: "raw",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 60, // en secondes
  });
  try {
    const reponse = await fetch(lien, { cache: "no-store" });
    if (reponse.ok) return reponse;
    console.error(`Cloudinary : lecture du document « ${publicId} » impossible (${reponse.status}).`);
  } catch (erreur) {
    console.error(`Cloudinary : lecture du document « ${publicId} » impossible :`, erreur);
  }
  return null;
}
