import { notFound } from "next/navigation";

/*
  « Attrape-tout » de l'espace admin : reçoit toutes les adresses qui ne correspondent à aucune page
  (ex. /etude, /stock/abc). Les vraies pages passent toujours avant lui.
  Il appelle notFound() pour afficher la 404 de l'admin (../not-found.tsx), avec le menu.
  Sans lui, Next.js afficherait la 404 générale (app/not-found.tsx), sans le menu.
*/
export default function AdresseInconnue() {
  notFound();
}
