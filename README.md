# Sun Solution — Espace admin

Espace d'administration interne du site [sun-solution.vercel.app](https://sun-solution.vercel.app/).

**État actuel : interface uniquement** (données fictives dans `src/mocks/`, aucun back-end ni base de données).

## Lancer le projet

```bash
npm install
npm run dev      # http://localhost:3001 (le site public garde le port 3000)
```

Autres commandes : `npm run build`, `npm run start`, `npm run lint`.

## Stack

Mêmes versions que le site public : Next.js 16.3.5 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS 4, React Compiler.

## Organisation

```
src/
  app/
    (auth)/connexion/  page de connexion (sans menu)
    (admin)/           écrans avec menu latéral + barre du haut
      page.tsx         tableau de bord
      etudes/          demandes d'étude gratuite (liste + détail + devis)
      messages/        messages du formulaire de contact
      devis-panier/    demandes de devis envoyées depuis le panier
      equipements/     catalogue produits, stock, catégories & marques
      nouveautes/      actualités de la page d'accueil (ordre, publication)
      projets/         projets & références
      parametres/      coordonnées, chiffres de l'accueil, notifications, devis
      compte/          profil et mot de passe
    globals.css        palette Sun Solution (identique au site public)
  components/
    layout/            Sidebar, Topbar, AdminShell
    ui/                composants réutilisables (Button, Field, Badge, DataTable, Modal, Toast…)
    <section>/         composants propres à chaque section (listes, détails, formulaires)
  lib/                 utilitaires (navigation, statuts, formats, stock, CSV…)
  mocks/               données fictives (à remplacer par la base de données)
  types/               types TypeScript partagés
```

## Pour brancher le back-end plus tard

Toutes les données viennent de `src/mocks/`, et chaque enregistrement est aujourd'hui
simulé par une notification (`toast(... "(démo)")`). Ce sont les deux endroits à remplacer
par les appels à la base de données.
