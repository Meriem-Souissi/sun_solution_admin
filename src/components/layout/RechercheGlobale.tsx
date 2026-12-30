"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rechercherPartout } from "@/actions/recherche";
import Icon from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import type { GroupeRecherche } from "@/types";

/*
  Recherche globale de la barre du haut : cherche dans toutes les rubriques de la BASE en même temps.
  - Le serveur (rechercherPartout) utilise les mêmes champs et la même règle que la recherche
    de chaque page (src/lib/recherche.ts) : les résultats sont toujours les mêmes.
  - On attend 300 ms après la dernière touche avant de chercher (pas une requête par lettre).
  - Chaque recherche a un numéro : une réponse arrivée en retard (texte déjà modifié) est ignorée.
*/

const ATTENTE_FRAPPE = 300; // ms après la dernière touche

export default function RechercheGlobale() {
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(false);
  // Sur téléphone : vrai quand la barre est ouverte avec la loupe
  const [mobileOuvert, setMobileOuvert] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Résultats affichés, et le texte auquel ils correspondent
  const [groupes, setGroupes] = useState<GroupeRecherche[]>([]);
  const [texteDesResultats, setTexteDesResultats] = useState("");
  const [erreur, setErreur] = useState(""); // session expirée, serveur injoignable…
  const numeroRecherche = useRef(0); // numéro de la DERNIÈRE recherche lancée

  // Ferme la liste (et la barre sur téléphone) quand on clique en dehors de la zone de recherche
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (zoneRef.current && !zoneRef.current.contains(e.target as Node)) {
        setOuvert(false);
        setMobileOuvert(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Sur téléphone : quand la barre s'ouvre, on place le curseur dans le champ
  useEffect(() => {
    if (mobileOuvert) inputRef.current?.focus();
  }, [mobileOuvert]);

  /* ---------- Recherche dans la base, 300 ms après la dernière touche ---------- */
  useEffect(() => {
    const texte = recherche.trim();
    if (!texte) return; // champ vide : rien à chercher (la liste est fermée)

    const numero = ++numeroRecherche.current;
    // Nouvelle touche avant 300 ms : le nettoyage annule cette minuterie, et une nouvelle démarre
    const minuterie = setTimeout(async () => {
      let reponse: Awaited<ReturnType<typeof rechercherPartout>>;
      try {
        reponse = await rechercherPartout(texte);
      } catch {
        reponse = { ok: false, erreur: "Recherche impossible pour le moment." };
      }
      // Réponse d'une recherche dépassée (on a tapé autre chose entre-temps) : on l'ignore
      if (numero !== numeroRecherche.current) return;
      if (reponse.ok) {
        setGroupes(reponse.groupes);
        setErreur("");
      } else {
        setErreur(reponse.erreur);
      }
      setTexteDesResultats(texte);
    }, ATTENTE_FRAPPE);
    return () => clearTimeout(minuterie);
  }, [recherche]);

  // Recherche en cours : les résultats affichés ne correspondent pas encore au texte tapé
  const enCours = recherche.trim() !== texteDesResultats;

  const afficherListe = ouvert && recherche.trim() !== "";

  // Clic sur un résultat ou sur la croix : on vide la barre, on ferme la liste et la barre mobile
  function fermer() {
    setRecherche("");
    setOuvert(false);
    setMobileOuvert(false);
  }

  return (
    <>
      {/* Loupe : visible seulement sur téléphone (sous 640 px), elle ouvre la barre */}
      <button
        type="button"
        aria-label="Ouvrir la recherche"
        onClick={() => setMobileOuvert(true)}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-(--line) bg-white text-(--ink) hover:border-(--forest) hover:text-(--forest) sm:hidden cursor-pointer"
      >
        <Icon name="search" size={18} />
      </button>

      {/*
        Zone de recherche :
        - sur téléphone : cachée, ou affichée par-dessus toute la barre du haut quand la loupe est cliquée ;
        - sur ordinateur (sm:) : toujours affichée normalement, comme avant.
      */}
      <div
        ref={zoneRef}
        className={cn(
          mobileOuvert ? "absolute inset-0 z-40 flex items-center gap-2 bg-(--cream) px-4" : "hidden",
          "sm:static sm:z-auto sm:flex sm:max-w-md sm:flex-1 sm:bg-transparent sm:px-0",
        )}
      >
        {/* Champ + liste des résultats (la liste se place sous le champ) */}
        <div className="relative flex-1">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--slate)"
          />
          <input
            ref={inputRef}
            type="search"
            aria-label="Recherche globale"
            placeholder="Rechercher un client, un produit, un projet…"
            value={recherche}
            onChange={(e) => {
              setRecherche(e.target.value);
              setOuvert(true);
            }}
            onFocus={() => setOuvert(true)}
            onClick={() => setOuvert(true)} // rouvre la liste après Échap
            onKeyDown={(e) => e.key === "Escape" && fermer()} // Échap ferme la liste (et la barre sur téléphone)
            className="h-10 w-full rounded-full border border-(--line) bg-white pl-10 pr-4 text-sm text-(--ink) outline-none placeholder:text-(--slate)/70 focus:border-(--forest)"
          />

          {/* ----- Liste des résultats ----- */}
          {afficherListe && (
            <div className="animate-step-in absolute inset-x-0 top-[calc(100%+8px)] z-40 max-h-[70vh] overflow-y-auto rounded-2xl border border-(--line) bg-white py-2 shadow-[0_20px_40px_-20px_rgba(23,36,46,0.4)]">
              {/* Recherche en cours (les anciens résultats restent affichés en dessous) */}
              {enCours && <p className="px-4 py-1.5 text-xs text-(--slate)">Recherche…</p>}

              {erreur && !enCours ? (
                <p role="alert" className="px-4 py-6 text-center text-sm text-(--terracotta)">
                  {erreur}
                </p>
              ) : groupes.length === 0 ? (
                !enCours && (
                  <p className="px-4 py-6 text-center text-sm text-(--slate)">Aucun résultat pour « {recherche.trim()} ».</p>
                )
              ) : (
                groupes.map((g) => (
                  <div key={g.titre} className="py-1">
                    {/* Titre de la rubrique + nombre de résultats */}
                    <p className="flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-(--slate)">
                      <Icon name={g.icon} size={13} />
                      {g.titre}
                      <span className="font-semibold text-(--slate)/70">({g.total})</span>
                    </p>

                    <ul>
                      {g.resultats.map((r) => (
                        <li key={r.id}>
                          <Link href={r.href} onClick={fermer} className="block px-4 py-2 hover:bg-(--sage)/60">
                            <span className="block truncate text-[13px] font-semibold text-(--ink)">{r.titre}</span>
                            <span className="block truncate text-xs text-(--slate)">{r.detail}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>

                    {/* Le serveur renvoie 5 résultats au plus : on indique combien il en reste */}
                    {g.total > g.resultats.length && (
                      <p className="px-4 pb-1 text-xs text-(--slate)">
                        + {g.total - g.resultats.length} autre(s) : précisez votre recherche.
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Croix : visible seulement sur téléphone, elle referme la barre */}
        <button
          type="button"
          aria-label="Fermer la recherche"
          onClick={fermer}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-(--line) bg-white text-(--ink) hover:border-(--forest) hover:text-(--forest) sm:hidden cursor-pointer"
        >
          <Icon name="x" size={18} />
        </button>
      </div>
    </>
  );
}
