-- Étape P3 : le stock ne peut jamais devenir négatif.
-- Le code le vérifie déjà (livraison, correction d'inventaire) ; cette règle est un filet de sécurité :
-- même si un futur code oubliait la vérification, PostgreSQL refuserait l'enregistrement.
-- (Prisma ne sait pas écrire ces règles CHECK dans schema.prisma : elles sont ajoutées à la main ici.)

ALTER TABLE "produits" ADD CONSTRAINT "produits_stock_positif" CHECK ("stock" >= 0);
ALTER TABLE "modeles" ADD CONSTRAINT "modeles_stock_positif" CHECK ("stock" >= 0);
