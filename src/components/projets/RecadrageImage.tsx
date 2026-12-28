"use client";

import { useRef, useState } from "react";
import Button from "@/components/ui/Button";
import type { LocalFile } from "@/components/ui/FileDropzone";
import Modal from "@/components/ui/Modal";

/*
  Fenêtre de recadrage d'une photo de projet.
  - On choisit la partie visible avec 3 curseurs : zoom, gauche ↔ droite, haut ↕ bas.
  - « Appliquer » dessine cette partie dans un <canvas> de 1600 × 900 px (format 16:9,
    comme les cartes du site) et renvoie la nouvelle image (JPG) au formulaire.
  Rien n'est envoyé sur un serveur : l'image reste dans le navigateur.
*/

const RATIO = 16 / 9; // format des cartes du site
const LARGEUR_FINALE = 1600; // taille de l'image recadrée, en pixels
const HAUTEUR_FINALE = 900;

/** Calcule la zone de la photo à garder (en pixels de la photo d'origine). */
function calculerZone(largeurPhoto: number, hauteurPhoto: number, zoom: number, posX: number, posY: number) {
  // 1. Le plus grand rectangle 16:9 qui tient dans la photo
  let largeur = largeurPhoto;
  let hauteur = largeurPhoto / RATIO;
  if (hauteur > hauteurPhoto) {
    hauteur = hauteurPhoto;
    largeur = hauteurPhoto * RATIO;
  }
  // 2. Le zoom réduit ce rectangle (zoom 2 → rectangle 2 fois plus petit)
  largeur = largeur / zoom;
  hauteur = hauteur / zoom;
  // 3. Les curseurs déplacent le rectangle : 0 % = tout à gauche (ou en haut), 100 % = tout à droite (ou en bas)
  const x = ((largeurPhoto - largeur) * posX) / 100;
  const y = ((hauteurPhoto - hauteur) * posY) / 100;
  return { x, y, largeur, hauteur };
}

export default function RecadrageImage({
  imageUrl,
  onClose,
  onApply,
}: {
  imageUrl: string;
  onClose: () => void;
  onApply: (image: LocalFile) => void;
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  // Taille réelle de la photo (connue une fois l'image chargée)
  const [taille, setTaille] = useState<{ largeur: number; hauteur: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [posX, setPosX] = useState(50); // 50 % = centré
  const [posY, setPosY] = useState(50);

  const zone = taille ? calculerZone(taille.largeur, taille.hauteur, zoom, posX, posY) : null;

  function appliquer() {
    const img = imgRef.current;
    if (!img || !zone) return;

    // On dessine seulement la zone choisie dans un canvas de 1600 × 900 px
    const canvas = document.createElement("canvas");
    canvas.width = LARGEUR_FINALE;
    canvas.height = HAUTEUR_FINALE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, zone.x, zone.y, zone.largeur, zone.hauteur, 0, 0, LARGEUR_FINALE, HAUTEUR_FINALE);

    // Le canvas devient un fichier JPG (qualité 85 %), puis une URL locale pour l'aperçu
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        onApply({
          id: `recadree-${Date.now()}`,
          fichier: new File([blob], "photo-recadree.jpg", { type: "image/jpeg" }),
          name: "photo-recadree.jpg",
          size: blob.size,
          url: URL.createObjectURL(blob),
          isImage: true,
        });
      },
      "image/jpeg",
      0.85,
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Recadrer la photo"
      description="Choisissez la partie visible sur la carte du site (format 16:9)."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Annuler
          </Button>
          <Button variant="primary" icon="check" onClick={appliquer} disabled={!zone}>
            Appliquer
          </Button>
        </>
      }
    >
      {/* Cadre 16:9 : on n'y voit que la zone choisie */}
      <div className="relative aspect-video overflow-hidden rounded-xl bg-(--cream-2)">
        {/*
          La photo est agrandie et décalée pour que seule la zone choisie apparaisse dans le cadre.
          Les pourcentages sont calculés à partir de la zone (voir calculerZone).
        */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={imageUrl}
          alt="Photo à recadrer"
          onLoad={(e) =>
            setTaille({ largeur: e.currentTarget.naturalWidth, hauteur: e.currentTarget.naturalHeight })
          }
          className={zone ? "absolute max-w-none" : "invisible"}
          style={
            zone && taille
              ? {
                  width: `${(taille.largeur / zone.largeur) * 100}%`,
                  left: `${(-zone.x / zone.largeur) * 100}%`,
                  top: `${(-zone.y / zone.hauteur) * 100}%`,
                }
              : undefined
          }
        />
      </div>

      {/* Les 3 curseurs */}
      <div className="mt-5 space-y-4">
        <Curseur label="Zoom" valeur={zoom} min={1} max={3} pas={0.05} onChange={setZoom} affichage={`× ${zoom.toFixed(1).replace(".", ",")}`} />
        <Curseur label="Gauche ↔ Droite" valeur={posX} min={0} max={100} pas={1} onChange={setPosX} affichage={`${posX} %`} />
        <Curseur label="Haut ↕ Bas" valeur={posY} min={0} max={100} pas={1} onChange={setPosY} affichage={`${posY} %`} />
      </div>

      {taille && (
        <p className="mt-4 text-xs text-(--slate)">
          Photo d&apos;origine : {taille.largeur} × {taille.hauteur} px → image recadrée : {LARGEUR_FINALE} × {HAUTEUR_FINALE} px.
        </p>
      )}
    </Modal>
  );
}

/* Un curseur avec son titre et sa valeur. */
function Curseur({
  label,
  valeur,
  min,
  max,
  pas,
  onChange,
  affichage,
}: {
  label: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  onChange: (n: number) => void;
  affichage: string; // valeur affichée à droite (ex. « × 1,5 »)
}) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-sm font-medium text-(--ink)">
        {label}
        <span className="text-(--slate)">{affichage}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={pas}
        value={valeur}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full cursor-pointer accent-(--forest)"
      />
    </label>
  );
}
