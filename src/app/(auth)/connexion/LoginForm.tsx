"use client";

import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { seConnecter } from "@/actions/connexion";
import { demanderLienReinitialisation } from "@/actions/motDePasseOublie";
import { EMAIL_REGEX } from "@/lib/validation";

/*
  Formulaire de connexion : vérifié par la Server Action seConnecter
  (compte dans la base, mot de passe comparé au hash, blocage après 5 échecs).

  Trois écrans dans le même composant :
  - "connexion" : e-mail + mot de passe
  - "oubli"     : mot de passe oublié → e-mail du compte → « Envoyer le lien »
  - "envoye"    : confirmation (toujours la même, que le compte existe ou non)
*/

export type Ecran = "connexion" | "oubli" | "envoye";

type LoginFormProps = {
  suite?: string; // page où revenir après la connexion (vérifiée côté serveur par seConnecter)
  ecranInitial?: Ecran; // "oubli" quand on arrive par « Demander un nouveau lien »
  motDePasseModifie?: boolean; // vrai juste après un nouveau mot de passe (page /reinitialiser)
};

export default function LoginForm({ suite, ecranInitial = "connexion", motDePasseModifie = false }: LoginFormProps) {
  const [ecran, setEcran] = useState<Ecran>(ecranInitial);
  const [succes, setSucces] = useState(motDePasseModifie ? "Mot de passe modifié. Connectez-vous avec votre nouveau mot de passe." : "");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [afficherMdp, setAfficherMdp] = useState(false);
  const [seSouvenir, setSeSouvenir] = useState(true);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  // Envoi du formulaire de connexion
  async function handleConnexion(e: FormEvent) {
    e.preventDefault(); // empêche le rechargement de la page

    if (!EMAIL_REGEX.test(email)) {
      setErreur("Veuillez saisir une adresse e-mail valide.");
      return;
    }
    if (motDePasse.length === 0) {
      setErreur("Veuillez saisir votre mot de passe.");
      return;
    }

    setErreur("");
    setChargement(true);
    try {
      // En cas de succès, seConnecter crée la session et redirige : on quitte la page.
      // On n'arrive donc à la suite que si la connexion est refusée.
      const resultat = await seConnecter(email, motDePasse, seSouvenir, suite);
      if (resultat && !resultat.ok) {
        setErreur(resultat.erreur);
        setChargement(false);
      }
    } catch {
      // Serveur ou base injoignable
      setErreur("Connexion impossible pour le moment. Réessayez dans quelques instants.");
      setChargement(false);
    }
  }

  // « Envoyer le lien » (écran mot de passe oublié)
  async function handleOubli(e: FormEvent) {
    e.preventDefault();

    if (!EMAIL_REGEX.test(email)) {
      setErreur("Veuillez saisir une adresse e-mail valide.");
      return;
    }

    setErreur("");
    setChargement(true);
    try {
      // Réponse toujours « ok » si l'adresse est bien écrite : l'e-mail part ensuite, côté serveur
      const resultat = await demanderLienReinitialisation(email);
      if (resultat.ok) setEcran("envoye");
      else setErreur(resultat.erreur);
    } catch {
      setErreur("Envoi impossible pour le moment. Réessayez dans quelques instants.");
    }
    setChargement(false);
  }

  // Change d'écran en effaçant les éventuels messages
  function allerA(nouvelEcran: Ecran) {
    setErreur("");
    setSucces("");
    setEcran(nouvelEcran);
  }

  /* ---------- Écran : e-mail envoyé ---------- */
  // Même message que le compte existe ou non : on ne révèle pas quelles adresses ont un compte.
  if (ecran === "envoye") {
    return (
      <div className="animate-step-in admin-card space-y-5 p-8">
        <div>
          <p className="section-title mb-2">Mot de passe oublié</p>
          <h2 className="text-2xl font-bold text-(--ink)">Vérifiez vos e-mails</h2>
        </div>
        <p className="flex items-start gap-2 rounded-[10px] bg-(--sage) px-4 py-3 text-sm text-(--forest)">
          <Icon name="mail" size={16} className="mt-0.5 shrink-0" />
          <span>
            Si un compte existe avec l&apos;adresse <strong>{email.trim()}</strong>, un e-mail vient de lui être
            envoyé. Le lien qu&apos;il contient est valable 30 minutes.
          </span>
        </p>
        <p className="text-xs text-(--slate)">
          Rien reçu après quelques minutes ? Vérifiez vos courriers indésirables, ou contactez le
          responsable technique de Sun Solution.
        </p>
        <Button variant="secondary" icon="chevron-left" className="w-full" onClick={() => allerA("connexion")}>
          Retour à la connexion
        </Button>
      </div>
    );
  }

  /* ---------- Écran : mot de passe oublié ---------- */
  if (ecran === "oubli") {
    return (
      <form onSubmit={handleOubli} noValidate className="animate-step-in admin-card space-y-5 p-8">
        <div>
          <p className="section-title mb-2">Mot de passe oublié</p>
          <h2 className="text-2xl font-bold text-(--ink)">Réinitialiser l&apos;accès</h2>
          <p className="mt-1 text-sm text-(--slate)">
            Saisissez l&apos;adresse e-mail de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.
          </p>
        </div>

        {erreur && (
          <p role="alert" className="flex items-center gap-2 rounded-[10px] bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
            <Icon name="alert" size={16} />
            {erreur}
          </p>
        )}

        <Field label="Adresse e-mail" htmlFor="email-oubli" required>
          <Input
            id="email-oubli"
            type="email"
            autoComplete="email"
            placeholder="vous@sun-sol.tn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>

        <Button type="submit" variant="sun" className="w-full" disabled={chargement}>
          {chargement ? "Envoi…" : "Envoyer le lien"}
        </Button>
        <Button variant="secondary" icon="chevron-left" className="w-full" onClick={() => allerA("connexion")}>
          Retour à la connexion
        </Button>
      </form>
    );
  }

  /* ---------- Écran : connexion ---------- */
  return (
    <form onSubmit={handleConnexion} noValidate className="animate-step-in admin-card space-y-5 p-8">
      <div>
        <p className="section-title mb-2">Espace admin</p>
        <h2 className="text-2xl font-bold text-(--ink)">Connexion</h2>
        <p className="mt-1 text-sm text-(--slate)">Accédez à l&apos;espace de gestion Sun Solution.</p>
      </div>

      {/* Message de succès (après un nouveau mot de passe) */}
      {succes && !erreur && (
        <p role="status" className="flex items-center gap-2 rounded-[10px] bg-(--sage) px-4 py-3 text-sm text-(--forest)">
          <Icon name="check-circle" size={16} />
          {succes}
        </p>
      )}

      {/* Message d'erreur général */}
      {erreur && (
        <p role="alert" className="flex items-center gap-2 rounded-[10px] bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
          <Icon name="alert" size={16} />
          {erreur}
        </p>
      )}

      <Field label="Adresse e-mail" htmlFor="email" required>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="vous@sun-sol.tn"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>

      <Field label="Mot de passe" htmlFor="mdp" required>
        <div className="relative">
          <Input
            id="mdp"
            type={afficherMdp ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            value={motDePasse}
            onChange={(e) => setMotDePasse(e.target.value)}
            className="pr-12"
          />
          {/* Bouton œil : afficher / masquer le mot de passe */}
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <label className="flex items-center gap-2 text-(--slate) cursor-pointer">
          <input
            type="checkbox"
            checked={seSouvenir}
            onChange={(e) => setSeSouvenir(e.target.checked)}
            className="h-4 w-4 accent-(--forest)"
          />
          Se souvenir de moi
        </label>
        <button
          type="button"
          onClick={() => allerA("oubli")}
          className="font-semibold text-(--forest-soft) hover:text-(--forest) cursor-pointer"
        >
          Mot de passe oublié ?
        </button>
      </div>

      <Button type="submit" variant="sun" className="w-full" disabled={chargement}>
        {chargement ? "Connexion en cours…" : "Se connecter"}
      </Button>

    </form>
  );
}
