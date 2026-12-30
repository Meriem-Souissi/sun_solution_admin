import { cn } from "@/lib/cn";
import { TYPE_PROJET_LABELS } from "@/lib/statuts";
import type { Etude, TypeProjet } from "@/types";

/*
  Graphique en barres empilées : nombre de demandes d'étude par mois,
  découpé par type de projet. Fait uniquement avec des <div> + Tailwind.

  - Survol d'une colonne : une infobulle affiche le détail du mois.
  - Un tableau invisible (sr-only) donne les mêmes chiffres aux lecteurs d'écran.
*/

// Couleur de chaque type de projet (ordre fixe, vérifié pour les daltoniens)
export const COULEURS_PROJET: Record<TypeProjet, string> = {
  autorisation: "#2a6fb5", // bleu
  autoproduction: "#e8951a", // orange Sun Solution
  pompage: "#7a5cc0", // violet
};

// Ordre d'empilement : du bas vers le haut de la barre
const TYPES: TypeProjet[] = ["autorisation", "autoproduction", "pompage"];

const NB_MOIS = 6;

export default function EtudesParMoisChart({
  etudes,
  maintenant,
}: {
  etudes: Pick<Etude, "dateCreation" | "typeProjet">[]; // seules ces 2 informations servent ici
  maintenant: Date;
}) {
  // 1. Liste des 6 derniers mois (du plus ancien au plus récent)
  const mois = [];
  for (let i = NB_MOIS - 1; i >= 0; i--) {
    const debut = new Date(maintenant.getFullYear(), maintenant.getMonth() - i, 1);

    // Études créées pendant ce mois
    const duMois = etudes.filter((e) => {
      const d = new Date(e.dateCreation);
      return d.getFullYear() === debut.getFullYear() && d.getMonth() === debut.getMonth();
    });

    mois.push({
      label: debut.toLocaleDateString("fr-FR", { month: "short" }), // « nov. »
      labelLong: debut.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }),
      total: duMois.length,
      // Nombre d'études par type de projet
      parType: {
        autorisation: duMois.filter((e) => e.typeProjet === "autorisation").length,
        autoproduction: duMois.filter((e) => e.typeProjet === "autoproduction").length,
        pompage: duMois.filter((e) => e.typeProjet === "pompage").length,
      },
    });
  }

  // 2. Le mois le plus chargé sert de référence pour la hauteur (100 %)
  const max = Math.max(...mois.map((m) => m.total), 1);

  return (
    <div>
      {/* Légende */}
      <div className="mb-5 flex flex-wrap gap-x-5 gap-y-2">
        {TYPES.map((type) => (
          <span key={type} className="flex items-center gap-2 text-[13px] text-(--slate)">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COULEURS_PROJET[type] }} />
            {TYPE_PROJET_LABELS[type]}
          </span>
        ))}
      </div>

      {/* Zone des barres */}
      <div className="flex h-52 items-end gap-2 border-b border-(--line) sm:gap-4" aria-hidden="true">
        {mois.map((m, index) => (
          <div
            key={m.labelLong}
            className="group relative flex h-full flex-1 flex-col items-center justify-end"
          >
            {/* Total au-dessus de la barre */}
            <span className="mb-1.5 text-xs font-semibold text-(--ink)">{m.total}</span>

            {/* Barre empilée : chaque segment a une hauteur proportionnelle (flex-grow) */}
            {m.total > 0 && (
              <div
                className="flex w-full max-w-11 flex-col-reverse gap-0.5 overflow-hidden rounded-t transition-opacity group-hover:opacity-85"
                style={{ height: `${(m.total / max) * 85}%` }}
              >
                {TYPES.filter((type) => m.parType[type] > 0).map((type) => (
                  <div
                    key={type}
                    className="basis-0"
                    style={{ flexGrow: m.parType[type], backgroundColor: COULEURS_PROJET[type] }}
                  />
                ))}
              </div>
            )}

            {/* Infobulle au survol */}
            <div
              className={cn(
                "pointer-events-none absolute top-0 z-10 hidden w-44 rounded-xl bg-(--ink) p-3 text-xs text-(--cream) shadow-lg group-hover:block",
                // Les colonnes au bord alignent l'infobulle à l'intérieur du graphique
                index === 0 ? "left-0" : index === NB_MOIS - 1 ? "right-0" : "left-1/2 -translate-x-1/2",
              )}
            >
              <p className="mb-2 font-semibold capitalize">{m.labelLong}</p>
              {TYPES.map((type) => (
                <p key={type} className="flex items-center justify-between gap-2 py-0.5">
                  <span className="flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: COULEURS_PROJET[type] }} />
                    {TYPE_PROJET_LABELS[type]}
                  </span>
                  <span className="font-semibold">{m.parType[type]}</span>
                </p>
              ))}
              <p className="mt-1.5 flex justify-between border-t border-white/15 pt-1.5 font-semibold">
                <span>Total</span>
                <span>{m.total}</span>
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Noms des mois sous les barres */}
      <div className="mt-2 flex gap-2 sm:gap-4" aria-hidden="true">
        {mois.map((m) => (
          <span key={m.labelLong} className="flex-1 text-center text-xs text-(--slate) capitalize">
            {m.label}
          </span>
        ))}
      </div>

      {/* Version tableau pour les lecteurs d'écran.
          sr-only est mis sur une <div> : un <table> ne peut pas rétrécir
          sous la largeur de son contenu et ferait déborder la page sur mobile. */}
      <div className="sr-only">
        <table>
          <caption>Demandes d&apos;étude par mois et par type de projet</caption>
          <thead>
            <tr>
              <th>Mois</th>
              {TYPES.map((type) => (
                <th key={type}>{TYPE_PROJET_LABELS[type]}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {mois.map((m) => (
              <tr key={m.labelLong}>
                <td>{m.labelLong}</td>
                {TYPES.map((type) => (
                  <td key={type}>{m.parType[type]}</td>
                ))}
                <td>{m.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
