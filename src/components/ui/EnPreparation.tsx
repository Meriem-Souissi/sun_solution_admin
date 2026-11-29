import Button from "./Button";
import { Card } from "./Card";
import EmptyState from "./EmptyState";
import type { IconName } from "./Icon";
import PageHeader from "./PageHeader";

/**
 * Contenu provisoire d'une section pas encore construite.
 * Chaque page qui l'utilise sera remplacée lors de son étape.
 */
export default function EnPreparation({
  title,
  icon,
  etape,
}: {
  title: string;
  icon: IconName;
  etape: number; // étape du plan où l'écran sera réalisé
}) {
  return (
    <>
      <PageHeader
        title={title}
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: title }]}
      />
      <Card>
        <EmptyState
          icon={icon}
          title="Section en préparation"
          description={`Cet écran sera réalisé à l'étape ${etape} du plan.`}
          action={
            <Button href="/" variant="secondary" icon="chevron-left">
              Retour au tableau de bord
            </Button>
          }
        />
      </Card>
    </>
  );
}
