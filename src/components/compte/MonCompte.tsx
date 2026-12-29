"use client";

import { useState } from "react";
import {
  changerMotDePasse,
  deconnecterAutresAppareils,
  modifierProfil,
  type ResultatCompte,
} from "@/actions/compte";
import { seDeconnecter } from "@/actions/connexion";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { initials } from "@/lib/format";
import { MOT_DE_PASSE_MIN, verifierChangementMotDePasse, verifierProfil } from "@/lib/validationCompte";
import type { AdminUser } from "@/types";

/*
  Mon compte : profil (nom, e-mail), changement de mot de passe et sessions.
  Chaque carte appelle sa Server Action (src/actions/compte.ts), qui revérifie tout.
  Mêmes règles des deux côtés : src/lib/validationCompte.ts.
*/

const MOT_DE_PASSE_VIDE = { actuel: "", nouveau: "", confirmation: "" };

// « 2 autres appareils », « 1 autre appareil »
function appareils(n: number) {
  return `${n} autre${n > 1 ? "s" : ""} appareil${n > 1 ? "s" : ""}`;
}

type Props = {
  admin: AdminUser; // l'admin connecté (nom + e-mail), lu par la page
  autresAppareils: number; // nombre d'autres sessions actives de ce compte
};

export default function MonCompte({ admin, autresAppareils }: Props) {
  const toast = useToast();

  const [profil, setProfil] = useState({ nom: admin.nom, email: admin.email });
  const [mdpProfil, setMdpProfil] = useState(""); // mot de passe actuel, demandé si l'e-mail change
  const [erreursProfil, setErreursProfil] = useState<Record<string, string>>({});

  const [mdp, setMdp] = useState(MOT_DE_PASSE_VIDE);
  const [erreursMdp, setErreursMdp] = useState<Record<string, string>>({});
  const [afficherMdp, setAfficherMdp] = useState(false); // œil : afficher / masquer

  // Action en cours (bouton grisé pendant l'envoi)
  const [enCours, setEnCours] = useState<"profil" | "mdp" | "appareils" | null>(null);

  // L'e-mail a-t-il été modifié ? (comparé comme le serveur : sans espaces, en minuscules)
  const emailModifie = profil.email.trim().toLowerCase() !== admin.email;

  /**
   * Appelle une action et gère les cas communs.
   * Renvoie le résultat, ou null si le serveur n'a pas répondu (toast rouge déjà affiché).
   */
  async function appeler(cle: "profil" | "mdp" | "appareils", action: () => Promise<ResultatCompte>) {
    setEnCours(cle);
    try {
      return await action();
    } catch {
      toast("Le serveur ne répond pas. Réessayez dans quelques instants.", "error");
      return null;
    } finally {
      setEnCours(null);
    }
  }

  /* ---------- Profil ---------- */
  async function enregistrerProfil() {
    // 1. Mêmes règles que le serveur ; mot de passe actuel si l'e-mail change
    const erreurs: Record<string, string> = verifierProfil(profil);
    if (emailModifie && mdpProfil === "") erreurs.actuel = "Saisissez votre mot de passe actuel pour changer l'e-mail.";
    setErreursProfil(erreurs);
    if (Object.keys(erreurs).length > 0) return;

    // 2. Server Action
    const resultat = await appeler("profil", () => modifierProfil(profil, emailModifie ? mdpProfil : undefined));
    if (!resultat) return;
    if (!resultat.ok) {
      // Erreur liée à un champ → sous le champ ; sinon → notification rouge
      if (resultat.champ) setErreursProfil({ [resultat.champ]: resultat.erreur });
      else toast(resultat.erreur, "error");
      return;
    }
    // Les champs affichent ce qui a été enregistré (nom sans espaces autour, e-mail en minuscules)
    setProfil({ nom: profil.nom.trim(), email: profil.email.trim().toLowerCase() });
    setMdpProfil("");
    toast(emailModifie ? "Profil enregistré. Utilisez la nouvelle adresse pour vous connecter." : "Profil enregistré.");
  }

  /* ---------- Mot de passe ---------- */
  async function enregistrerMotDePasse() {
    // 1. Mêmes règles que le serveur
    const erreurs = verifierChangementMotDePasse(mdp);
    setErreursMdp(erreurs);
    if (Object.keys(erreurs).length > 0) return;

    // 2. Server Action
    const resultat = await appeler("mdp", () => changerMotDePasse(mdp));
    if (!resultat) return;
    if (!resultat.ok) {
      if (resultat.champ) setErreursMdp({ [resultat.champ]: resultat.erreur });
      else toast(resultat.erreur, "error");
      return;
    }
    setMdp(MOT_DE_PASSE_VIDE); // on vide les champs
    const n = resultat.appareils ?? 0;
    toast(n > 0 ? `Mot de passe modifié. ${appareils(n)} déconnecté${n > 1 ? "s" : ""}.` : "Mot de passe modifié.");
  }

  /* ---------- Autres appareils ---------- */
  async function deconnecterAutres() {
    const resultat = await appeler("appareils", deconnecterAutresAppareils);
    if (!resultat) return;
    if (!resultat.ok) {
      toast(resultat.erreur, "error");
      return;
    }
    const n = resultat.appareils ?? 0;
    toast(n > 0 ? `${appareils(n)} déconnecté${n > 1 ? "s" : ""}.` : "Aucun autre appareil n'était connecté.");
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Mon compte"
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Mon compte" }]}
      />

      <div className="grid gap-6 xl:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Profil" />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field label="Nom affiché" htmlFor="nom" required error={erreursProfil.nom}>
                <Input
                  id="nom"
                  value={profil.nom}
                  onChange={(e) => setProfil({ ...profil, nom: e.target.value })}
                  invalid={!!erreursProfil.nom}
                />
              </Field>
              <Field
                label="E-mail de connexion"
                htmlFor="email"
                required
                error={erreursProfil.email}
                hint="Sert à vous connecter."
              >
                <Input
                  id="email"
                  type="email"
                  value={profil.email}
                  onChange={(e) => setProfil({ ...profil, email: e.target.value })}
                  invalid={!!erreursProfil.email}
                />
              </Field>
              {/* Visible seulement si l'e-mail change : c'est l'identifiant de connexion */}
              {emailModifie && (
                <Field
                  label="Mot de passe actuel"
                  htmlFor="mdp-profil"
                  required
                  error={erreursProfil.actuel}
                  hint="Demandé pour changer l'e-mail de connexion."
                  className="md:col-span-2"
                >
                  <Input
                    id="mdp-profil"
                    type="password"
                    autoComplete="current-password"
                    value={mdpProfil}
                    onChange={(e) => setMdpProfil(e.target.value)}
                    invalid={!!erreursProfil.actuel}
                    className="md:max-w-[calc(50%-10px)]"
                  />
                </Field>
              )}
              <div className="flex justify-end md:col-span-2">
                <Button variant="sun" icon="check" onClick={enregistrerProfil} disabled={enCours !== null}>
                  {enCours === "profil" ? "Enregistrement…" : "Enregistrer"}
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Mot de passe"
              description={`Au moins ${MOT_DE_PASSE_MIN} caractères. Les autres appareils seront déconnectés.`}
              actions={
                <Button
                  variant="ghost"
                  size="sm"
                  icon={afficherMdp ? "eye-off" : "eye"}
                  onClick={() => setAfficherMdp(!afficherMdp)}
                >
                  {afficherMdp ? "Masquer" : "Afficher"}
                </Button>
              }
            />
            <CardBody className="grid gap-5 md:grid-cols-2">
              <Field label="Mot de passe actuel" htmlFor="actuel" required error={erreursMdp.actuel} className="md:col-span-2">
                <Input
                  id="actuel"
                  type={afficherMdp ? "text" : "password"}
                  autoComplete="current-password"
                  value={mdp.actuel}
                  onChange={(e) => setMdp({ ...mdp, actuel: e.target.value })}
                  invalid={!!erreursMdp.actuel}
                  className="md:max-w-[calc(50%-10px)]"
                />
              </Field>
              <Field label="Nouveau mot de passe" htmlFor="nouveau" required error={erreursMdp.nouveau}>
                <Input
                  id="nouveau"
                  type={afficherMdp ? "text" : "password"}
                  autoComplete="new-password"
                  value={mdp.nouveau}
                  onChange={(e) => setMdp({ ...mdp, nouveau: e.target.value })}
                  invalid={!!erreursMdp.nouveau}
                />
              </Field>
              <Field label="Confirmer le nouveau mot de passe" htmlFor="confirmation" required error={erreursMdp.confirmation}>
                <Input
                  id="confirmation"
                  type={afficherMdp ? "text" : "password"}
                  autoComplete="new-password"
                  value={mdp.confirmation}
                  onChange={(e) => setMdp({ ...mdp, confirmation: e.target.value })}
                  invalid={!!erreursMdp.confirmation}
                />
              </Field>
              <div className="flex justify-end md:col-span-2">
                <Button variant="primary" icon="lock" onClick={enregistrerMotDePasse} disabled={enCours !== null}>
                  {enCours === "mdp" ? "Modification…" : "Changer le mot de passe"}
                </Button>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* ===== Colonne de droite ===== */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardBody className="flex flex-col items-center text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-(image:--sun) text-xl font-bold text-white">
                {initials(profil.nom || "?")}
              </span>
              <p className="mt-3 font-semibold text-(--ink)">{profil.nom || "—"}</p>
              <p className="text-sm text-(--slate)">{profil.email}</p>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-(--sage) px-3 py-1 text-xs font-semibold text-(--forest)">
                <Icon name="lock" size={13} />
                Administrateur
              </span>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Session" />
            <CardBody className="space-y-3">
              <p className="text-sm text-(--slate)">Fermez votre session si vous utilisez un ordinateur partagé.</p>
              {/* Formulaire → Server Action : supprime la session (base + cookie) puis va sur /connexion */}
              <form action={seDeconnecter}>
                <Button type="submit" variant="secondary" icon="logout" className="w-full">
                  Se déconnecter
                </Button>
              </form>

              {/* Autres appareils encore connectés (nombre lu par la page, mis à jour après chaque action) */}
              <div className="border-t border-(--line) pt-3">
                {autresAppareils > 0 ? (
                  <>
                    <p className="mb-3 text-sm text-(--slate)">
                      {appareils(autresAppareils)} connecté{autresAppareils > 1 ? "s" : ""} à ce compte.
                    </p>
                    <Button
                      variant="secondary"
                      icon="logout"
                      className="w-full"
                      onClick={deconnecterAutres}
                      disabled={enCours !== null}
                    >
                      {enCours === "appareils" ? "Déconnexion…" : "Déconnecter les autres appareils"}
                    </Button>
                  </>
                ) : (
                  <p className="text-sm text-(--slate)">Aucun autre appareil connecté.</p>
                )}
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
