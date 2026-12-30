import type { Metadata } from "next";
import Image from "next/image";
import { redirect, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { lireChiffresConnexion } from "@/lib/donnees/parametres";
import { PARAMETRES_DEFAUT } from "@/lib/parametresDefaut";
import { adminConnecte } from "@/lib/session";
import LoginForm from "./LoginForm";

/**
 * Les 3 chiffres affichés à gauche (mêmes que la page d'accueil du site, réglés dans Paramètres).
 * C'est la porte d'entrée de l'admin : si la base ne répond pas, on affiche les valeurs
 * par défaut plutôt qu'une page d'erreur (ce ne sont que des chiffres décoratifs).
 */
async function lireChiffres() {
  // Page lue à CHAQUE visite (et jamais pendant le build) : appelé AVANT le try,
  // pour que le catch ne puisse pas « avaler » le signal interne de Next.
  await connection();

  try {
    // Fonction sans contrôle de session : on n'est pas encore connecté sur cette page
    return await lireChiffresConnexion();
  } catch (erreur) {
    // Les erreurs internes de Next (redirection, 404…) doivent continuer leur chemin
    unstable_rethrow(erreur);
    console.error("Connexion : paramètres illisibles, valeurs par défaut affichées :", erreur);
    return {
      anneesExperience: PARAMETRES_DEFAUT.anneesExperience,
      garantiePanneaux: PARAMETRES_DEFAUT.garantiePanneaux,
      clientsSatisfaits: PARAMETRES_DEFAUT.clientsSatisfaits,
    };
  }
}

/**
 * Vrai si une session VALIDE existe déjà (vérifiée dans la base, pas seulement le cookie).
 * Si la base ne répond pas : on affiche le formulaire (la connexion affichera l'erreur).
 */
async function estDejaConnecte() {
  await connection(); // avant le try, pour la même raison que plus haut

  try {
    return (await adminConnecte()) !== null;
  } catch (erreur) {
    unstable_rethrow(erreur);
    console.error("Connexion : session illisible, formulaire affiché :", erreur);
    return false;
  }
}

export const metadata: Metadata = { title: "Connexion" };

/*
  Page de connexion — en dehors du groupe (admin),
  donc sans menu latéral ni barre du haut.
  Grand écran : photo à gauche + formulaire à droite.
  Mobile : formulaire seul.
*/
export default async function ConnexionPage({ searchParams }: PageProps<"/connexion">) {
  // Déjà connecté → tableau de bord (redirect() en dehors de tout try/catch)
  if (await estDejaConnecte()) redirect("/");

  // suite   : page demandée avant d'arriver ici (ajoutée par proxy.ts), revérifiée par seConnecter
  // ecran   : "oubli" quand on vient du bouton « Demander un nouveau lien » (/reinitialiser)
  // modifie : présent juste après un nouveau mot de passe → message de succès
  const { suite, ecran, modifie } = await searchParams;
  const chiffres = await lireChiffres();

  return (
    <div className="flex min-h-screen">
      {/* ----- Panneau visuel (caché sur mobile) ----- */}
      <div className="relative hidden w-1/2 overflow-hidden lg:block">
        <Image
          src="/images/heroSection.jpg"
          alt=""
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
        {/* Voile bleu marine par-dessus la photo pour rendre le texte lisible */}
        <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(14,53,85,0.92)_0%,rgba(20,72,112,0.78)_55%,rgba(184,66,15,0.55)_100%)]" />

        <div className="relative flex h-full flex-col justify-between p-12 text-(--cream)">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-1">
              <Image src="/images/logo.png" alt="Sun Solution" width={44} height={44} className="h-10 w-10 object-contain" />
            </span>
            <span className="text-lg font-bold tracking-wide">SUN SOLUTION</span>
          </div>

          <div className="max-w-md">
            <p className="mb-4 flex items-center gap-2.5 text-xs font-semibold uppercase tracking-wider text-(--gold) before:h-px before:w-5 before:bg-(--gold) before:content-['']">
              Espace d&apos;administration
            </p>
            <h1 className="text-4xl font-bold leading-tight">
              L&apos;énergie solaire, pensée simplement.
            </h1>
            <p className="mt-4 text-(--cream)/75">
              Suivez les demandes d&apos;étude, répondez aux clients et mettez à jour le
              catalogue du site, depuis un seul endroit.
            </p>
          </div>

          {/* Chiffres repris du site public */}
          <div className="grid grid-cols-3 gap-6 border-t border-white/15 pt-6">
            <div>
              <p className="text-2xl font-bold">{chiffres.anneesExperience} ans</p>
              <p className="text-xs text-(--cream)/65">d&apos;expérience terrain</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{chiffres.garantiePanneaux} ans</p>
              <p className="text-xs text-(--cream)/65">garantie modules</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{chiffres.clientsSatisfaits}%</p>
              <p className="text-xs text-(--cream)/65">clients satisfaits</p>
            </div>
          </div>
        </div>
      </div>

      {/* ----- Formulaire ----- */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {/* Logo visible seulement sur mobile (le panneau de gauche est caché) */}
          <div className="mb-8 flex justify-center lg:hidden">
            <Image src="/images/logo.png" alt="Sun Solution" width={110} height={110} priority />
          </div>
          <LoginForm
            suite={typeof suite === "string" ? suite : undefined}
            ecranInitial={ecran === "oubli" ? "oubli" : "connexion"}
            motDePasseModifie={modifie === "1"}
          />
        </div>
      </div>
    </div>
  );
}
