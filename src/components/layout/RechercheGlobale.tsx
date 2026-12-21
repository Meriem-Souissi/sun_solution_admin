"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/cn";
import { correspond } from "@/lib/recherche";
import { devisPanier } from "@/mocks/devisPanier";
import { produits } from "@/mocks/equipements";
import { etudes } from "@/mocks/etudes";
import { messages } from "@/mocks/messages";
import { projets } from "@/mocks/projets";

/*
  Recherche globale de la barre du haut : cherche dans toutes les rubriques en même temps.
  Mêmes champs que la recherche de chaque page (voir lib/recherche.ts).
*/

// Une ligne de résultat
type Resultat = { id: string; href: string; titre: string; detail: string };
// Une rubrique (Études, Messages…) et ses résultats
type Groupe = { titre: string; icon: IconName; resultats: Resultat[] };

const MAX_PAR_GROUPE = 5; // au-delà, on invite à utiliser la recherche de la page

export default function RechercheGlobale() {
  const [recherche, setRecherche] = useState("");
  const [ouvert, setOuvert] = useState(false);
  // Sur téléphone : vrai quand la barre est ouverte avec la loupe
  const [mobileOuvert, setMobileOuvert] = useState(false);
  const zoneRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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

  /* ---------- Résultats, groupés par rubrique ---------- */
  const tousLesGroupes: Groupe[] = [
    {
      titre: "Études",
      icon: "clipboard",
      resultats: etudes
        .filter((e) => correspond([e.nom, e.telephone, e.email], recherche))
        .map((e) => ({ id: e.id, href: `/etudes/${e.id}`, titre: e.nom, detail: `${e.reference} · ${e.telephone}` })),
    },
    {
      titre: "Devis panier",
      icon: "cart",
      resultats: devisPanier
        .filter((d) => correspond([d.nom, d.telephone, d.email], recherche))
        .map((d) => ({ id: d.id, href: `/devis-panier/${d.id}`, titre: d.nom, detail: `${d.reference} · ${d.telephone}` })),
    },
    {
      titre: "Messages",
      icon: "mail",
      resultats: messages
        .filter((m) => correspond([m.nom, m.email, m.telephone], recherche))
        .map((m) => ({ id: m.id, href: `/messages/${m.id}`, titre: m.nom, detail: m.email })),
    },
    {
      titre: "Équipements",
      icon: "panel",
      resultats: produits
        .filter((p) => correspond([p.nom, p.categorie, p.marque], recherche))
        .map((p) => ({ id: p.id, href: `/equipements/${p.id}`, titre: p.nom, detail: `${p.categorie} · ${p.marque}` })),
    },
    {
      titre: "Projets",
      icon: "briefcase",
      resultats: projets
        .filter((p) => correspond([p.titre, p.gouvernorat, p.categorie], recherche))
        .map((p) => ({ id: p.id, href: `/projets/${p.id}`, titre: p.titre, detail: `${p.categorie} · ${p.gouvernorat}` })),
    },
  ];
  // On n'affiche que les rubriques qui ont des résultats
  const groupes = tousLesGroupes.filter((g) => g.resultats.length > 0);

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
              {groupes.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-(--slate)">Aucun résultat pour « {recherche.trim()} ».</p>
              ) : (
                groupes.map((g) => (
                  <div key={g.titre} className="py-1">
                    {/* Titre de la rubrique + nombre de résultats */}
                    <p className="flex items-center gap-2 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider text-(--slate)">
                      <Icon name={g.icon} size={13} />
                      {g.titre}
                      <span className="font-semibold text-(--slate)/70">({g.resultats.length})</span>
                    </p>

                    <ul>
                      {g.resultats.slice(0, MAX_PAR_GROUPE).map((r) => (
                        <li key={r.id}>
                          <Link href={r.href} onClick={fermer} className="block px-4 py-2 hover:bg-(--sage)/60">
                            <span className="block truncate text-[13px] font-semibold text-(--ink)">{r.titre}</span>
                            <span className="block truncate text-xs text-(--slate)">{r.detail}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>

                    {g.resultats.length > MAX_PAR_GROUPE && (
                      <p className="px-4 pb-1 text-xs text-(--slate)">
                        + {g.resultats.length - MAX_PAR_GROUPE} autre(s) : précisez votre recherche.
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
