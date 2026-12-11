import { useState } from "react";
import type { Contrato } from "./api/types";
import Upload from "./pages/Upload";
import Sparring from "./pages/Sparring";
import Juicio from "./pages/Juicio";

export type Pantalla = "upload" | "sparring" | "juicio";

export interface Sesion {
  contrato: Contrato | null;
  rol: string;
  perdidas: number[]; // cláusulas que el usuario perdió en el sparring
}

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("upload");
  const [sesion, setSesion] = useState<Sesion>({ contrato: null, rol: "", perdidas: [] });
  const props = { sesion, setSesion, ir: setPantalla };

  return (
    <div className="min-h-full">
      {pantalla === "upload" && <Upload {...props} />}
      {pantalla === "sparring" && <Sparring {...props} />}
      {pantalla === "juicio" && <Juicio {...props} />}
      <footer className="fixed bottom-2 w-full text-center text-xs text-tenue">
        Simulación con fines de preparación. No constituye asesoría legal.
      </footer>
    </div>
  );
}
