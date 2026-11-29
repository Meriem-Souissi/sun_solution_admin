import type { ReactNode } from "react";
import Icon, { type IconName } from "./Icon";

export default function EmptyState({
  icon = "inbox",
  title,
  description,
  action,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-(--sage) text-(--forest)">
        <Icon name={icon} size={26} />
      </span>
      <h3 className="text-base font-bold text-(--ink)">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-(--slate)">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
