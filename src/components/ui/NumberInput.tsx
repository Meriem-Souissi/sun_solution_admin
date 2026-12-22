"use client";

import { useState } from "react";

/*
  Champ de saisie d'un nombre (prix, quantité, taux…).

  Pourquoi pas <input type="number"> ?
  - Certains navigateurs (ex. Firefox) laissent taper des lettres dedans.
  - Il est difficile d'effacer un « 0 » quand la valeur est contrôlée par React.

  Ici, on utilise un champ texte et on refuse tout caractère qui n'est
  pas un chiffre (ou la virgule / le point, si les décimales sont permises).
  `inputMode` affiche quand même le clavier numérique sur téléphone.
*/
export default function NumberInput({
  value,
  onChange,
  decimales = 0,
  max,
  placeholder = "0",
  className,
  ...props
}: {
  value: number;
  onChange: (valeur: number) => void;
  decimales?: number; // nombre de chiffres autorisés après la virgule (0 = entier)
  max?: number; // valeur maximale (ex. 100 pour un pourcentage) : au-delà, la frappe est ignorée
  placeholder?: string;
  className?: string; // style complet du champ (ex. : "input-class")
  id?: string; // pour relier le champ à son <label htmlFor>
  "aria-label"?: string;
  disabled?: boolean; // champ grisé, non modifiable
}) {
  // Texte affiché dans le champ (0 → champ vide, pour pouvoir l'effacer)
  const [texte, setTexte] = useState(value === 0 ? "" : String(value).replace(".", ","));

  // Format accepté : des chiffres, puis éventuellement une virgule et N décimales
  // ex. avec decimales = 3 : "250", "250,", "250,5", "250,125"
  const format = decimales > 0 ? new RegExp(`^\\d*([.,]\\d{0,${decimales}})?$`) : /^\d*$/;

  function handleChange(saisie: string) {
    // Caractère interdit (lettre, deuxième virgule…) : on ignore la frappe
    if (!format.test(saisie)) return;

    // Conversion en nombre : « 250,5 » → 250.5 ; champ vide → 0
    const nombre = Number(saisie.replace(",", ".")) || 0;
    // Au-delà du maximum : on ignore la frappe (ex. « 150 » refusé, le champ garde « 15 »)
    if (max !== undefined && nombre > max) return;

    setTexte(saisie);
    onChange(nombre);
  }

  return (
    <input
      type="text"
      inputMode={decimales > 0 ? "decimal" : "numeric"}
      value={texte}
      onChange={(e) => handleChange(e.target.value)}
      placeholder={placeholder}
      className={className}
      {...props}
    />
  );
}
