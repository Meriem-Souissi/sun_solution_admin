import Button from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import Icon from "@/components/ui/Icon";

/*
  Page 404 de l'espace admin : affichée DANS le menu et la barre du haut.
  Elle apparaît dans deux cas :
  - une adresse qui n'existe pas (ex. /etude au lieu de /etudes) → voir [...inconnu]/page.tsx ;
  - un élément introuvable (ex. /etudes/999) → notFound() dans la page de détail.
*/

export const metadata = { title: "Page introuvable" };

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-12">
      <Card className="p-6 text-center sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-(--sage) text-(--forest)">
          <Icon name="search" size={26} />
        </div>
        {/* section-title est en « flex » : justify-center le centre */}
        <p className="section-title mt-5 justify-center">Erreur 404</p>
        <h1 className="mt-2 text-2xl font-bold text-(--ink) sm:text-3xl">Page introuvable</h1>
        <p className="mx-auto mt-3 max-w-md text-sm text-(--slate)">
          Cette page n&apos;existe pas, ou l&apos;élément demandé a été supprimé. Vérifiez l&apos;adresse ou
          utilisez le menu.
        </p>
        <div className="mt-6">
          <Button href="/" variant="sun" icon="chevron-left">
            Retour au tableau de bord
          </Button>
        </div>
      </Card>
    </div>
  );
}
