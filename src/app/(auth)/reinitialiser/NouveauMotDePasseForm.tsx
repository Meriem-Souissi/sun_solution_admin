"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { reinitialiserMotDePasse } from "@/actions/motDePasseOublie";
import { MOT_DE_PASSE_MIN, verifierNouveauMotDePasse } from "@/lib/validationCompte";

/*
  Formulaire « Nouveau mot de passe » (page /reinitialiser).
  Les règles sont vérifiées ici pour le confort, puis REVÉRIFIÉES par la Server Action.
  Succès → retour à la connexion avec le message « Mot de passe modifié ».
*/
export default function NouveauMotDePasseForm({ jeton, email }: { jeton: string; email: string }) {
  const router = useRouter();
  const [nouveau, setNouveau] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [afficherMdp, setAfficherMdp] = useState(false);
  const [erreurs, setErreurs] = useState<{ nouveau?: string; confirmation?: string }>({});
  const [erreur, setErreur] = useState(""); // erreur générale (lien plus valable, serveur…)
  const [lienInvalide, setLienInvalide] = useState(false);
  const [chargement, setChargement] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // empêche le rechargement de la page

    // 1. Vérification dans le navigateur (mêmes règles que le serveur)
    const erreurNouveau = verifierNouveauMotDePasse(nouveau);
    if (erreurNouveau || confirmation !== nouveau) {
      setErreurs({
        nouveau: erreurNouveau ?? undefined,
        confirmation: !erreurNouveau && confirmation !== nouveau ? "Les deux mots de passe ne sont pas identiques." : undefined,
      });
      return;
    }

    // 2. Envoi au serveur
    setErreurs({});
    setErreur("");
    setChargement(true);
    try {
      const resultat = await reinitialiserMotDePasse(jeton, nouveau, confirmation);
      if (resultat.ok) {
        // replace : le bouton « Retour » du navigateur ne revient pas sur ce formulaire
        router.replace("/connexion?modifie=1");
        return; // on garde « Enregistrement… » pendant le changement de page
      }
      if (resultat.champ) setErreurs({ [resultat.champ]: resultat.erreur });
      else setErreur(resultat.erreur);
      if (resultat.lienInvalide) setLienInvalide(true);
    } catch {
      // Serveur ou base injoignable
      setErreur("Enregistrement impossible pour le moment. Réessayez dans quelques instants.");
    }
    setChargement(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="animate-step-in admin-card space-y-5 p-8">
      <div>
        <p className="section-title mb-2">Mot de passe oublié</p>
        <h1 className="text-2xl font-bold text-(--ink)">Nouveau mot de passe</h1>
        <p className="mt-1 text-sm text-(--slate)">
          Compte : <span className="font-semibold text-(--ink)">{email}</span>
        </p>
      </div>

      {/* Message d'erreur général */}
      {erreur && (
        <p role="alert" className="flex items-start gap-2 rounded-[10px] bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
          {erreur}
        </p>
      )}

      {/* Lien plus valable : inutile de laisser le formulaire, on propose un nouveau lien */}
      {lienInvalide ? (
        <Button href="/connexion?ecran=oubli" variant="sun" className="w-full">
          Demander un nouveau lien
        </Button>
      ) : (
        <>
          <Field label="Nouveau mot de passe" htmlFor="nouveau" required error={erreurs.nouveau} hint={`Au moins ${MOT_DE_PASSE_MIN} caractères.`}>
            <div className="relative">
              <Input
                id="nouveau"
                type={afficherMdp ? "text" : "password"}
                autoComplete="new-password"
                value={nouveau}
                onChange={(e) => setNouveau(e.target.value)}
                invalid={!!erreurs.nouveau}
                className="pr-12"
              />
              {/* Bouton œil : afficher / masquer les deux champs */}
              <button
                type="button"
                onClick={() => setAfficherMdp(!afficherMdp)}
                aria-label={afficherMdp ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-(--slate) hover:text-(--forest) cursor-pointer"
              >
                <Icon name={afficherMdp ? "eye-off" : "eye"} size={18} />
              </button>
            </div>
          </Field>

          <Field label="Confirmer le nouveau mot de passe" htmlFor="confirmation" required error={erreurs.confirmation}>
            <Input
              id="confirmation"
              type={afficherMdp ? "text" : "password"}
              autoComplete="new-password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              invalid={!!erreurs.confirmation}
            />
          </Field>

          <p className="text-xs text-(--slate)">
            Tous les appareils connectés à ce compte seront déconnectés.
          </p>

          <Button type="submit" variant="sun" className="w-full" disabled={chargement}>
            {chargement ? "Enregistrement…" : "Enregistrer le mot de passe"}
          </Button>
        </>
      )}

      <Button href="/connexion" variant="secondary" icon="chevron-left" className="w-full">
        Retour à la connexion
      </Button>
    </form>
  );
}
