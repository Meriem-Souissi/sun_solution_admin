import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import Button from "@/components/ui/Button";
import Icon from "@/components/ui/Icon";
import { LIEN_INVALIDE, trouverDemandeValide } from "@/lib/reinitialisation";
import NouveauMotDePasseForm from "./NouveauMotDePasseForm";

export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  // Le jeton est dans l'adresse de la page : on ne la transmet jamais à un autre site
  referrer: "no-referrer",
};

/*
  Page ouverte par le lien de l'e-mail « Mot de passe oublié » (accessible sans être connecté).
  - lien valable → formulaire « Nouveau mot de passe »
  - lien expiré, déjà utilisé ou modifié → explication + bouton « Demander un nouveau lien »
  Ouvrir la page ne consomme PAS le lien (certaines messageries ouvrent les liens
  pour les analyser) : il n'est utilisé qu'à l'enregistrement du nouveau mot de passe.
*/
export default async function ReinitialiserPage({ searchParams }: PageProps<"/reinitialiser">) {
  await connection(); // page lue à chaque visite, jamais pendant le build

  const { jeton } = await searchParams;
  const demande = await trouverDemandeValide(jeton);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Image src="/images/logo.png" alt="Sun Solution" width={110} height={110} priority />
        </div>

        {demande && typeof jeton === "string" ? (
          <NouveauMotDePasseForm jeton={jeton} email={demande.admin.email} />
        ) : (
          <div className="animate-step-in admin-card space-y-5 p-8">
            <div>
              <p className="section-title mb-2">Mot de passe oublié</p>
              <h1 className="text-2xl font-bold text-(--ink)">Lien plus valable</h1>
            </div>
            <p className="flex items-start gap-2 rounded-[10px] bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
              <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
              {LIEN_INVALIDE}
            </p>
            <Button href="/connexion?ecran=oubli" variant="sun" className="w-full">
              Demander un nouveau lien
            </Button>
            <Button href="/connexion" variant="secondary" icon="chevron-left" className="w-full">
              Retour à la connexion
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
