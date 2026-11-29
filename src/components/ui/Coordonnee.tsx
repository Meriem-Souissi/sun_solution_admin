import Icon, { type IconName } from "./Icon";

/** Une ligne de coordonnées : icône ronde + valeur (téléphone, e-mail, adresse…). */
export default function Coordonnee({ icon, valeur }: { icon: IconName; valeur: string }) {
  return (
    <p className="flex items-center gap-3 text-sm text-(--ink)">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-(--sage) text-(--forest)">
        <Icon name={icon} size={15} />
      </span>
      <span className="min-w-0 break-all">{valeur}</span>
    </p>
  );
}
