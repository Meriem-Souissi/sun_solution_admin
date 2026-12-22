import { Card } from "@/components/ui/Card";

/*
  Écran de chargement de l'espace admin (squelette).
  Next.js l'affiche AUTOMATIQUEMENT à la place du contenu pendant qu'une page se charge
  (utile avec une connexion lente). Le menu et la barre du haut restent affichés et utilisables.
  Les blocs gris qui « pulsent » imitent une page type : titre, chiffres clés, puis une liste.
*/

// Un bloc gris : la taille est donnée par className
function Bloc({ className }: { className: string }) {
  return <div className={`rounded-lg bg-(--line) ${className}`} />;
}

export default function Chargement() {
  return (
    // role="status" + texte caché : annonce « Chargement de la page… » aux lecteurs d'écran
    <div role="status" className="animate-pulse">
      <span className="sr-only">Chargement de la page…</span>

      {/* ----- En-tête : fil d'Ariane, petit titre, titre, description ----- */}
      <Bloc className="h-3 w-32" />
      <Bloc className="mt-5 h-3 w-24" />
      <Bloc className="mt-3 h-8 w-56" />
      <Bloc className="mt-3 h-3 w-full max-w-lg" />

      {/* ----- Chiffres clés ----- */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <Card key={n} className="flex items-center gap-4 p-5">
            <Bloc className="h-11 w-11 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Bloc className="h-3 w-24" />
              <Bloc className="h-6 w-14" />
            </div>
          </Card>
        ))}
      </div>

      {/* ----- Liste : barre de recherche + lignes ----- */}
      <Card className="mt-6 overflow-hidden">
        <div className="border-b border-(--line) p-4">
          <Bloc className="h-11 w-full max-w-sm rounded-xl" />
        </div>
        <ul className="divide-y divide-(--line)">
          {[1, 2, 3, 4, 5].map((n) => (
            <li key={n} className="flex items-center gap-4 px-5 py-4">
              <div className="flex-1 space-y-2">
                <Bloc className="h-3.5 w-2/5" />
                <Bloc className="h-3 w-1/4" />
              </div>
              <Bloc className="h-6 w-20 rounded-full" />
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
