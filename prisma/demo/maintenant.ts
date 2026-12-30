/*
  Date « d'aujourd'hui » utilisée par toutes les données fictives.

  On la fixe au lieu d'utiliser new Date() pour que la démo reste cohérente
  (ex. : un message reçu « il y a 3 h » le restera, et les délais de 48h
  ne passeront pas tous « en retard » dans quelques jours).
  Elle ne sert qu'aux données de démo (prisma/demo) : le seed décale ensuite les dates des
  études et des messages pour qu'elles paraissent récentes. L'application, elle, utilise toujours la vraie heure.
*/
export const MAINTENANT = new Date("2026-11-29T10:00:00+01:00");
