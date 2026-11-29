"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";

/*
  Formulaire de connexion — interface uniquement.
  Aucune vérification réelle : n'importe quel e-mail valide + mot de passe
  permet d'entrer. La vraie authentification viendra avec le back-end.

  Trois écrans dans le même composant :
  - "connexion"     : e-mail + mot de passe
  - "oubli"         : demande de réinitialisation du mot de passe
  - "oubli-envoye"  : confirmation (simulée) de l'envoi de l'e-mail
*/

type Ecran = "connexion" | "oubli" | "oubli-envoye";

// Vérification simple du format d'un e-mail
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const router = useRouter();

  const [ecran, setEcran] = useState<Ecran>("connexion");
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [afficherMdp, setAfficherMdp] = useState(false);
  const [seSouvenir, setSeSouvenir] = useState(true);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  // Envoi du formulaire de connexion
  function handleConnexion(e: FormEvent) {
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
    // Simulation d'un appel serveur (0,8 s), puis redirection vers le tableau de bord
    setTimeout(() => router.push("/"), 800);
  }

  // Envoi du formulaire « mot de passe oublié »
  function handleOubli(e: FormEvent) {
    e.preventDefault();
    if (!EMAIL_REGEX.test(email)) {
      setErreur("Veuillez saisir une adresse e-mail valide.");
      return;
    }
    setErreur("");
    setEcran("oubli-envoye"); // simulation : aucun e-mail n'est envoyé
  }

  // Change d'écran en effaçant l'éventuel message d'erreur
  function allerA(nouvelEcran: Ecran) {
    setErreur("");
    setEcran(nouvelEcran);
  }

  /* ---------- Écran : e-mail de réinitialisation envoyé ---------- */
  if (ecran === "oubli-envoye") {
    return (
      <div className="animate-step-in admin-card p-8 text-center">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-(--success-bg) text-(--success)">
          <Icon name="check-circle" size={28} />
        </span>
        <h2 className="text-xl font-bold text-(--ink)">Vérifiez votre boîte mail</h2>
        <p className="mt-2 text-sm text-(--slate)">
          Si un compte existe pour <strong className="text-(--ink)">{email}</strong>, vous
          recevrez un lien pour choisir un nouveau mot de passe.
        </p>
        <Button variant="secondary" icon="chevron-left" className="mt-6" onClick={() => allerA("connexion")}>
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
            Saisissez votre adresse e-mail, nous vous enverrons un lien de réinitialisation.
          </p>
        </div>

        <Field label="Adresse e-mail" htmlFor="email-oubli" required error={erreur}>
          <Input
            id="email-oubli"
            type="email"
            autoComplete="email"
            placeholder="vous@sun-sol.tn"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={erreur !== ""}
          />
        </Field>

        <Button type="submit" variant="sun" className="w-full">
          Envoyer le lien
        </Button>
        <button
          type="button"
          onClick={() => allerA("connexion")}
          className="flex w-full items-center justify-center gap-1 text-sm font-semibold text-(--forest-soft) hover:text-(--forest) cursor-pointer"
        >
          <Icon name="chevron-left" size={15} />
          Retour à la connexion
        </button>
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

      {/* Message d'erreur général */}
      {erreur && (
        <p className="flex items-center gap-2 rounded-[10px] bg-(--danger-bg) px-4 py-3 text-sm text-(--terracotta)">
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

      {/* Rappel temporaire : pas encore de vraie authentification */}
      <p className="flex items-start gap-2 rounded-[10px] bg-(--sage) px-4 py-3 text-xs text-(--forest)">
        <Icon name="info" size={15} className="mt-0.5 shrink-0" />
        Version de démonstration : n&apos;importe quel e-mail valide et mot de passe permettent d&apos;entrer.
      </p>
    </form>
  );
}
