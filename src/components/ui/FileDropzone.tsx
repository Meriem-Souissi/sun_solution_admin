"use client";

import { useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import Icon from "./Icon";

export interface LocalFile {
  id: string;
  name: string;
  size: number;
  /** Le fichier lui-même (pour l'envoyer, par exemple sur Cloudinary). */
  fichier: File;
  /** URL locale, pour l'aperçu dans la page. */
  url: string;
  isImage: boolean;
}

let counter = 0;

function toLocal(file: File): LocalFile {
  return {
    id: `f-${++counter}`,
    fichier: file,
    name: file.name,
    size: file.size,
    url: URL.createObjectURL(file),
    isImage: file.type.startsWith("image/"),
  };
}

/**
 * Le fichier correspond-il au type attendu (`accept`) ?
 * Le bouton « parcourir » filtre déjà les fichiers, mais pas le glisser-déposer :
 * on refait donc la vérification ici.
 * Formats gérés : "image/*", "application/pdf", ".pdf" (séparés par des virgules).
 */
function fichierAccepte(file: File, accept: string) {
  return accept.split(",").some((type) => {
    const t = type.trim().toLowerCase();
    if (t.startsWith(".")) return file.name.toLowerCase().endsWith(t); // extension
    if (t.endsWith("/*")) return file.type.startsWith(t.slice(0, -1)); // ex. "image/"
    return file.type === t; // type exact
  });
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}

/**
 * Zone de dépôt d'images ou de PDF avec aperçu.
 * Les fichiers restent dans le navigateur ; le formulaire décide quand les envoyer.
 */
export default function FileDropzone({
  accept = "image/*",
  multiple = false,
  label = "Glissez-déposez un fichier ou cliquez pour parcourir",
  hint,
  value,
  onChange,
}: {
  accept?: string;
  multiple?: boolean;
  label?: string;
  hint?: string;
  value: LocalFile[];
  onChange: (files: LocalFile[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [refus, setRefus] = useState(""); // message si un fichier a le mauvais format

  function add(list: FileList | null) {
    if (!list || list.length === 0) return;
    // On garde seulement les fichiers du bon type
    const fichiers = Array.from(list);
    const valides = fichiers.filter((f) => fichierAccepte(f, accept));
    setRefus(
      valides.length < fichiers.length
        ? accept.includes("pdf")
          ? "Format refusé : déposez un fichier PDF."
          : "Format refusé : déposez une image (JPG, PNG…)."
        : "",
    );
    if (valides.length === 0) return;
    const added = valides.map(toLocal);
    if (multiple) {
      onChange([...value, ...added]);
    } else {
      value.forEach((f) => URL.revokeObjectURL(f.url));
      onChange(added.slice(0, 1));
    }
  }

  function remove(id: string) {
    const f = value.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.url);
    onChange(value.filter((x) => x.id !== id));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    add(e.dataTransfer.files);
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors cursor-pointer",
          dragging
            ? "border-(--gold) bg-(--warning-bg)"
            : "border-(--line) bg-(--cream) hover:border-(--forest-soft) hover:bg-(--sage)/50",
        )}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-(--forest) shadow-sm">
          <Icon name="upload" size={20} />
        </span>
        <span className="text-sm font-semibold text-(--ink)">{label}</span>
        {hint && <span className="text-xs text-(--slate)">{hint}</span>}
      </button>
      {refus && (
        <p role="alert" className="flex items-center gap-1 text-xs text-(--terracotta)">
          <Icon name="alert" size={13} />
          {refus}
        </p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />

      {value.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {value.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-3 rounded-xl border border-(--line) bg-white p-2.5"
            >
              {f.isImage ? (
                // Aperçu local (blob:) : <img> plutôt que next/image
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={f.url}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-(--danger-bg) text-(--terracotta)">
                  <Icon name="file" size={20} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-(--ink)">{f.name}</p>
                <p className="text-xs text-(--slate)">{formatSize(f.size)}</p>
              </div>
              <button
                type="button"
                aria-label={`Retirer ${f.name}`}
                onClick={() => remove(f.id)}
                className="rounded-full p-1.5 text-(--slate) hover:bg-(--danger-bg) hover:text-(--terracotta) cursor-pointer"
              >
                <Icon name="x" size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
