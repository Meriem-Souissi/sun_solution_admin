# Sun Solution — Espace admin

Espace d'administration interne du site [sun-solution.vercel.app](https://sun-solution.vercel.app/).

**État actuel : back-end en cours** : les données sont dans une base PostgreSQL (via Prisma 7).
Les formulaires du site public ne sont pas encore reliés à l'admin.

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
      etudes/          demandes d'étude (liste + détail + devis)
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
  actions/             Server Actions : toutes les écritures dans la base
  lib/                 utilitaires (navigation, statuts, formats, stock, CSV…)
    donnees/           lectures dans la base (serveur uniquement)
  types/               types TypeScript partagés
prisma/
  schema.prisma        tables de la base
  migrations/          modifications de la base, dans l'ordre
  seed.ts              remplit une base de DÉVELOPPEMENT avec la démo
  demo/                données de démo (utilisées seulement par le seed)
scripts/               outils en ligne de commande (créer un admin, mot de passe…)
```

## Base de données

- Le fichier `.env` (jamais commité) contient l'adresse de la base (`DATABASE_URL`) et les clés des services.
- Appliquer les migrations : `npx prisma migrate deploy`
- Créer un compte admin : `npm run admin:creer`
- Données de démo : `npx prisma db seed`
  ⚠️ **Base de développement uniquement** : le seed commence par VIDER les tables.

Les données de démo (`prisma/demo/`) ne doivent jamais être importées par l'application :
une règle ESLint le refuse (`npm run lint`).
