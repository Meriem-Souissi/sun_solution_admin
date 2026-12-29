/*
  Crée un compte administrateur, depuis le terminal.

  Lancement :  npm run admin:creer

  Le script demande le nom, l'e-mail et le mot de passe (qui ne s'affiche pas),
  puis enregistre SEULEMENT le hash du mot de passe dans la base.
  Le mot de passe n'est écrit nulle part : ni dans le code, ni dans le .env, ni sur GitHub.
*/
import { hasherMotDePasse } from "../src/lib/motDePasse";
import { estEmailValide, NOM_MAX, verifierNouveauMotDePasse } from "../src/lib/validationCompte";
import { demander, demanderSecret, prisma, terminer } from "./outils-admin";

async function main() {
  console.log("\nCréation d'un compte administrateur\n");

  // 1. Nom
  const nom = await demander("Nom : ");
  if (nom === "" || nom.length > NOM_MAX) throw new Error(`Le nom doit contenir entre 1 et ${NOM_MAX} caractères.`);

  // 2. E-mail (en minuscules : « Contact@… » et « contact@… » sont la même adresse)
  const email = (await demander("E-mail : ")).toLowerCase();
  if (!estEmailValide(email)) throw new Error("Adresse e-mail invalide.");
  if (await prisma.admin.findUnique({ where: { email } })) {
    throw new Error("Un compte existe déjà avec cet e-mail. Pour changer son mot de passe : npm run admin:mot-de-passe");
  }

  // 3. Mot de passe, tapé 2 fois (rien ne s'affiche pendant la saisie)
  const motDePasse = await demanderSecret("Mot de passe (au moins 10 caractères) : ");
  const erreur = verifierNouveauMotDePasse(motDePasse);
  if (erreur) throw new Error(erreur);
  if ((await demanderSecret("Confirmer le mot de passe : ")) !== motDePasse) {
    throw new Error("Les deux mots de passe sont différents.");
  }

  // 4. Récapitulatif avant d'enregistrer (une faute de frappe dans l'e-mail empêcherait de se connecter)
  console.log(`\nNom    : ${nom}\nE-mail : ${email}`);
  const reponse = (await demander("Créer ce compte ? (o/n) : ")).toLowerCase();
  if (reponse !== "o" && reponse !== "oui") throw new Error("Création annulée : aucun compte n'a été créé.");

  // 5. Enregistrement : seulement le hash
  await prisma.admin.create({
    data: { nom, email, motDePasseHash: await hasherMotDePasse(motDePasse) },
  });
  console.log(`\n✅ Compte créé pour ${email}\n`);
}

main()
  .catch((erreur) => {
    // Message simple pour une erreur prévue ; process.exitCode = 1 signale l'échec au terminal
    console.error(`\n❌ ${erreur instanceof Error ? erreur.message : erreur}\n`);
    process.exitCode = 1;
  })
  .finally(terminer);
