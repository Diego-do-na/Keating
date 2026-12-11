import type { Dispatch, SetStateAction } from "react";
import type { Pantalla, Sesion } from "../App";

export interface PaginaProps {
  sesion: Sesion;
  setSesion: Dispatch<SetStateAction<Sesion>>;
  ir: (p: Pantalla) => void;
}

// STUB: lo implementa la tarea de Cauce de la pantalla Upload (ver SPEC.md, sección UI).
export default function Upload(_props: PaginaProps) {
  return <main className="p-10 font-titulo text-3xl text-acento">Upload</main>;
}
