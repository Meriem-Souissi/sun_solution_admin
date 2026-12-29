/*
  Test de l'envoi d'e-mails, dans le terminal :

    npm run email:test

  Il demande une adresse, y envoie un e-mail de test avec les réglages SMTP
  du fichier .env, puis affiche ✅ ou ❌ avec la raison.
  À relancer à chaque changement de service (Gmail → Topnet → Brevo…).
*/
import { demander, terminer } from "./outils-admin"; // charge aussi le fichier .env
import { envoyerEmail } from "../src/lib/email";
import { estEmailValide } from "../src/lib/validationCompte";

async function main() {
  console.log("Test d'envoi d'e-mail — Admin Sun Solution\n");

  // Rappel des réglages utilisés (JAMAIS le mot de passe)
  console.log(`Serveur d'envoi : ${process.env.SMTP_HOST || "(non réglé)"}, port ${process.env.SMTP_PORT || "(non réglé)"}`);
  console.log(`Expéditeur      : ${process.env.EMAIL_EXPEDITEUR || "(non réglé)"}\n`);

  const a = await demander("Adresse qui doit recevoir le test : ");
  if (!estEmailValide(a)) {
    console.log("❌ Adresse invalide. Rien n'a été envoyé.");
    process.exitCode = 1;
    return;
  }

  console.log("Envoi en cours…");
  const date = new Date().toLocaleString("fr-FR", { timeZone: "Africa/Tunis" });
  const resultat = await envoyerEmail({
    a,
    sujet: "Test d'envoi — Admin Sun Solution",
    texte:
      "Bonjour,\n\n" +
      "Cet e-mail confirme que l'espace admin Sun Solution peut envoyer des e-mails.\n\n" +
      `Envoyé le ${date} (heure de Tunis), par le serveur ${process.env.SMTP_HOST}.\n\n` +
      "— Espace admin Sun Solution",
  });

  if (resultat.ok) {
    console.log(`✅ E-mail envoyé à ${a}. Regardez la boîte de réception (et le dossier « Spam »).`);
  } else {
    console.log(`❌ ${resultat.erreur}`);
    process.exitCode = 1; // signale l'échec au terminal
  }
}

main()
  .catch((erreur) => {
    console.error("❌ Erreur inattendue :", erreur);
    process.exitCode = 1;
  })
  .finally(terminer);
