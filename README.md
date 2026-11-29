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
    (admin)/           écrans avec menu latéral + barre du haut
      composants/      vitrine des composants de base (référence visuelle)
      etudes/, messages/…  une page par section (provisoire tant que l'étape n'est pas faite)
    globals.css        palette Sun Solution (identique au site public)
  components/
    layout/            Sidebar, Topbar, AdminShell
    ui/                composants réutilisables (Button, Field, Badge, DataTable, Modal, Toast…)
  lib/                 utilitaires (navigation, statuts, formats de date/prix)
  mocks/               données fictives
  types/               types TypeScript partagés
```
