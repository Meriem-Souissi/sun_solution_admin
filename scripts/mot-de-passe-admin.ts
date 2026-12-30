/*
  Remet un nouveau mot de passe à un compte administrateur, depuis le terminal
  (solution de secours si l'e-mail « Mot de passe oublié » ne peut pas partir).

  Lancement :  npm run admin:mot-de-passe

  Effets : nouveau hash enregistré, compte débloqué (compteur d'échecs remis à 0),
  et TOUTES ses sessions supprimées (tous les appareils sont déconnectés).
*/
import { hasherMotDePasse } from "../src/lib/motDePasse";
import { verifierNouveauMotDePasse } from "../src/lib/validationCompte";
import { demander, demanderSecret, prisma, terminer } from "./outils-admin";

async function main() {
  console.log("\nNouveau mot de passe d'un compte administrateur\n");

  // 1. Le compte
  const email = (await demander("E-mail du compte : ")).toLowerCase();
  const admin = await prisma.admin.findUnique({ where: { email }, select: { id: true } });
  if (!admin) throw new Error("Aucun compte avec cet e-mail.");

  // 2. Nouveau mot de passe, tapé 2 fois (rien ne s'affiche pendant la saisie)
  const motDePasse = await demanderSecret("Nouveau mot de passe (au moins 10 caractères) : ");
  const erreur = verifierNouveauMotDePasse(motDePasse);
  if (erreur) throw new Error(erreur);
  if ((await demanderSecret("Confirmer le mot de passe : ")) !== motDePasse) {
    throw new Error("Les deux mots de passe sont différents.");
  }

  // 3. Transaction : nouveau hash + compte débloqué + toutes ses sessions supprimées, ou rien
  const motDePasseHash = await hasherMotDePasse(motDePasse);
  const [, sessions] = await prisma.$transaction([
    prisma.admin.update({
      where: { id: admin.id },
      data: { motDePasseHash, tentativesEchouees: 0, bloqueJusqua: null },
    }),
    prisma.session.deleteMany({ where: { adminId: admin.id } }),
  ]);
  console.log(`\n✅ Mot de passe changé pour ${email} (${sessions.count} appareil(s) déconnecté(s))\n`);
}

main()
  .catch((erreur) => {
    console.error(`\n❌ ${erreur instanceof Error ? erreur.message : erreur}\n`);
    process.exitCode = 1;
  })
  .finally(terminer);
