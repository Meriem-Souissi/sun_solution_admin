-- Renomme la valeur « panneau » en « module » (nom de la page /calculateurs/module du site).
-- RENAME VALUE garde les données : les produits qui avaient « panneau » auront « module ».
ALTER TYPE "Calculateur" RENAME VALUE 'panneau' TO 'module';
