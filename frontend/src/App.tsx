import { useState } from "react";
import type { Ataque, Contrato } from "./api/types";
import Upload from "./pages/Upload";
import Sparring from "./pages/Sparring";
import Juicio from "./pages/Juicio";
import { Shell } from "./components/shell";

export type Pantalla = "upload" | "sparring" | "juicio";

export interface Sesion {
  contrato: Contrato | null;
  rol: string;
  perdidas: number[]; // cláusulas que el usuario perdió en el sparring
  ataques?: Ataque[]; // ataques generados en el sparring (alimenta el contador)
  defendidas?: number[]; // n de los ataques ya defendidos
}

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("upload");
  const [sesion, setSesion] = useState<Sesion>({ contrato: null, rol: "", perdidas: [] });
  const props = { sesion, setSesion, ir: setPantalla };

  const defendidas = sesion.defendidas ?? [];
  const sinDefender = (sesion.ataques ?? []).filter((a) => !defendidas.includes(a.n)).length;

  return (
    <Shell
      pantalla={pantalla}
      ir={setPantalla}
      tituloContrato={sesion.contrato?.titulo ?? null}
      sinDefender={sinDefender}
    >
      {pantalla === "upload" && <Upload {...props} />}
      {pantalla === "sparring" && <Sparring {...props} />}
      {pantalla === "juicio" && <Juicio {...props} />}
    </Shell>
  );
}
