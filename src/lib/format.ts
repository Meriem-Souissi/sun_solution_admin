const LOCALE = "fr-FR";

/* Toutes les dates sont affichées à l'heure de Tunis, que la page soit
   calculée sur le serveur (Vercel = heure UTC) ou dans le navigateur.
   Sans cela, l'heure pourrait différer d'1 h entre les deux. */
const FUSEAU = "Africa/Tunis";

/** 28/11/2026 */
export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(LOCALE, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: FUSEAU,
  });
}

/** 28/11/2026 à 14:05 */
export function formatDateTime(iso: string) {
  const heure = new Date(iso).toLocaleTimeString(LOCALE, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: FUSEAU,
  });
  return `${formatDate(iso)} à ${heure}`;
}

/** « dimanche 29 novembre 2026 » */
export function formatDateLongue(date: Date) {
  return date.toLocaleDateString(LOCALE, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: FUSEAU,
  });
}

/** « il y a 3 h », « il y a 2 j » — relatif à `maintenant`. */
export function formatRelative(iso: string, maintenant: Date) {
  const minutes = Math.round((maintenant.getTime() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  return `il y a ${Math.round(heures / 24)} j`;
}

/** Initiales d'un nom complet : « Sami Ben Ali » → « SB ». */
export function initials(nomComplet: string) {
  return nomComplet
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0]?.toUpperCase())
    .join("");
}

/** Montant en dinars tunisiens : 12 500,000 DT */
export function formatPrice(valeur: number) {
  return (
    valeur.toLocaleString(LOCALE, { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + " DT"
  );
}

/* ---------- Champs <input type="datetime-local"> ----------
   Ce type de champ attend « 2026-12-02T09:30 » (sans fuseau).
   La Tunisie est à UTC+1 toute l'année (pas d'heure d'été),
   on ajoute donc simplement 1 h à l'heure UTC, et inversement. */

const UNE_HEURE = 3_600_000;

/** Date ISO → valeur du champ (« 2026-12-02T09:30 », heure de Tunis) */
export function versChampDate(iso: string) {
  return new Date(new Date(iso).getTime() + UNE_HEURE).toISOString().slice(0, 16);
}

/** Valeur du champ (heure de Tunis) → date ISO */
export function depuisChampDate(valeur: string) {
  return new Date(valeur + ":00+01:00").toISOString();
}

/**
 * Puissance installée : saisie en kWc, affichée en MWc à partir de 1 000 kWc.
 * 2.2 → « 2,2 kWc » ; 1737.7 → « 1,74 MWc »
 */
export function formatPuissance(kwc: number) {
  if (kwc >= 1000) {
    return (kwc / 1000).toLocaleString(LOCALE, { maximumFractionDigits: 2 }) + " MWc";
  }
  return kwc.toLocaleString(LOCALE, { maximumFractionDigits: 1 }) + " kWc";
}
