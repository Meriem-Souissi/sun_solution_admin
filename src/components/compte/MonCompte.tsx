"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { Card, CardBody, CardHeader } from "@/components/ui/Card";
import { Field, Input } from "@/components/ui/Field";
import Icon from "@/components/ui/Icon";
import PageHeader from "@/components/ui/PageHeader";
import { useToast } from "@/components/ui/Toast";
import { initials } from "@/lib/format";
import { EMAIL_REGEX } from "@/lib/validation";
import { adminUser } from "@/mocks/admin";

/*
  Mon compte : profil (nom, e-mail), changement de mot de passe et déconnexion.
  Interface uniquement : rien n'est vraiment enregistré, on affiche une notification.
*/

const MOT_DE_PASSE_VIDE = { actuel: "", nouveau: "", confirmation: "" };

export default function MonCompte() {
  const toast = useToast();

  const [profil, setProfil] = useState({ nom: adminUser.nom, email: adminUser.email });
  const [erreursProfil, setErreursProfil] = useState<Record<string, string>>({});

  const [mdp, setMdp] = useState(MOT_DE_PASSE_VIDE);
  const [erreursMdp, setErreursMdp] = useState<Record<string, string>>({});
  const [afficherMdp, setAfficherMdp] = useState(false); // œil : afficher / masquer

  /* ---------- Profil ---------- */
  function enregistrerProfil() {
    const erreurs: Record<string, string> = {};
    if (!profil.nom.trim()) erreurs.nom = "Le nom est obligatoire.";
    if (!EMAIL_REGEX.test(profil.email)) erreurs.email = "Adresse e-mail invalide.";
    setErreursProfil(erreurs);

    if (Object.keys(erreurs).length === 0) toast("Profil mis à jour (démo)");
  }

  /* ---------- Mot de passe ---------- */
  function changerMotDePasse() {
    const erreurs: Record<string, string> = {};
    if (!mdp.actuel) erreurs.actuel = "Saisissez votre mot de passe actuel.";
    if (mdp.nouveau.length < 8) erreurs.nouveau = "8 caractères minimum.";
    else if (mdp.nouveau === mdp.actuel) erreurs.nouveau = "Le nouveau mot de passe doit être différent de l'actuel.";
    if (mdp.confirmation !== mdp.nouveau) erreurs.confirmation = "Les deux mots de passe ne sont pas identiques.";
    setErreursMdp(erreurs);

    if (Object.keys(erreurs).length > 0) return;
    toast("Mot de passe modifié (démo)");
    setMdp(MOT_DE_PASSE_VIDE); // on vide les champs
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Mon compte"
        breadcrumb={[{ label: "Accueil", href: "/" }, { label: "Mon compte" }]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ===== Colonne principale ===== */}
        <div className="min-w-0 space-y-6 lg:col-span-2">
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
                hint="Sert à vous connecter et à recevoir le lien « mot de passe oublié »."
              >
                <Input
                  id="email"
                  type="email"
                  value={profil.email}
                  onChange={(e) => setProfil({ ...profil, email: e.target.value })}
                  invalid={!!erreursProfil.email}
                />
              </Field>
              <div className="flex justify-end md:col-span-2">
                <Button variant="sun" icon="check" onClick={enregistrerProfil}>
                  Enregistrer
                </Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Mot de passe"
              description="Au moins 8 caractères."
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
                <Button variant="primary" icon="lock" onClick={changerMotDePasse}>
                  Changer le mot de passe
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
              <Button href="/connexion" variant="secondary" icon="logout" className="w-full">
                Se déconnecter
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
