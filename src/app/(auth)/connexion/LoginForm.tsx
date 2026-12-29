"use client";

import { useState, type FormEvent } from "react";
import Button from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import { seConnecter } from "@/actions/connexion";
import { EMAIL_REGEX } from "@/lib/validation";

/*
  Formulaire de connexion : vérifié par la Server Action seConnecter
  (compte dans la base, mot de passe comparé au hash, blocage après 5 échecs).

  Deux écrans dans le même composant :
  - "connexion" : e-mail + mot de passe
  - "oubli"     : mot de passe oublié (contacter le responsable technique,
                  en attendant l'envoi d'e-mails)
*/

type Ecran = "connexion" | "oubli";

// suite : page où revenir après la connexion (vérifiée côté serveur par seConnecter)
export default function LoginForm({ suite }: { suite?: string }) {
  const [ecran, setEcran] = useState<Ecran>("connexion");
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

  // Change d'écran en effaçant l'éventuel message d'erreur
  function allerA(nouvelEcran: Ecran) {
    setErreur("");
    setEcran(nouvelEcran);
  }

  /* ---------- Écran : mot de passe oublié ---------- */
  // En attendant le service d'e-mail : pas de faux « e-mail envoyé »,
  // le mot de passe est remis par le responsable technique (npm run admin:mot-de-passe).
  if (ecran === "oubli") {
    return (
      <div className="animate-step-in admin-card space-y-5 p-8">
        <div>
          <p className="section-title mb-2">Mot de passe oublié</p>
          <h2 className="text-2xl font-bold text-(--ink)">Réinitialiser l&apos;accès</h2>
        </div>
        <p className="flex items-start gap-2 rounded-[10px] bg-(--sage) px-4 py-3 text-sm text-(--forest)">
          <Icon name="info" size={16} className="mt-0.5 shrink-0" />
          Contactez le responsable technique de Sun Solution : il vous donnera un nouveau mot de passe.
        </p>
        <Button variant="secondary" icon="chevron-left" className="w-full" onClick={() => allerA("connexion")}>
          Retour à la connexion
        </Button>
      </div>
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
