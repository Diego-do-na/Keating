import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Ataque } from "../api/types";
import { FxEscaneo } from "../fx";
import { AgentPresence, AnimatedNumber, Aviso, Button, GlassCard, Kpi, Skeleton } from "../components/ui";
import { ResumenFundamentos, unirFundamentos } from "../components/fundamentos";
import { PanelDefensa, TablaAtaques, type ResultadoDefensa } from "../components/sparring";
import type { PaginaProps } from "./Upload";

type Carga = "trabajando" | "listo" | "error";

export default function Sparring({ sesion, setSesion, ir }: PaginaProps) {
  const contrato = sesion.contrato;
  const [ataques, setAtaques] = useState<Ataque[]>(() => sesion.ataques ?? []);
  const [recientes, setRecientes] = useState<number[]>([]);
  const [carga, setCarga] = useState<Carga>(() => (sesion.ataques?.length ? "listo" : "trabajando"));
  const [resultados, setResultados] = useState<Record<number, ResultadoDefensa>>({});
  const [abierto, setAbierto] = useState<number | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const sesionRef = useRef(sesion);
  sesionRef.current = sesion;
  const contratoCargado = useRef<string | null>(null);
  const acumulados = useRef<Ataque[]>([]);

  const cargar = useCallback((forzar = false) => {
    if (!contrato) return;
    const guardados = sesionRef.current.ataques ?? [];
    const cambioContrato = contratoCargado.current !== null && contratoCargado.current !== contrato.id;
    if (!forzar && guardados.length > 0 && !cambioContrato) {
      acumulados.current = [...guardados];
      setAtaques([...guardados]);
      setCarga("listo");
      return;
    }
    contratoCargado.current = contrato.id;
    acumulados.current = [];
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setAtaques([]);
    setRecientes([]);
    setResultados({});
    setSesion((s) => ({ ...s, ataques: [], defendidas: [], perdidas: [] }));
    setCarga("trabajando");
    const rol = sesionRef.current.rol;
    api
      .ataques(contrato.id, rol, (a) => {
        if (c.signal.aborted) return;
        if (acumulados.current.some((x) => x.n === a.n)) return;
        acumulados.current.push(a);
        const sig = [...acumulados.current];
        setAtaques(sig);
        setRecientes((prev) => (prev.includes(a.n) ? prev : [...prev, a.n]));
        setSesion((s) => ({ ...s, ataques: sig }));
      }, c.signal)
      .then(() => { if (!c.signal.aborted) setCarga("listo"); })
      .catch(() => { if (!c.signal.aborted) setCarga("error"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contrato?.id, sesion.rol]);

  useEffect(() => {
    cargar();
    return () => ctrl.current?.abort();
  }, [cargar]);

  async function defender(n: number, defensa: string) {
    if (!contrato) return;
    const r = await api.defensa(contrato.id, n, defensa);
    setResultados((prev) => ({ ...prev, [n]: { ...r, defensa } }));
    setSesion((s) => {
      const defendidas = Array.from(new Set([...(s.defendidas ?? []), n]));
      const resto = s.perdidas.filter((x) => x !== n);
      return { ...s, defendidas, perdidas: r.puntaje < 60 ? [...resto, n] : resto };
    });
  }

  if (!contrato) {
    return (
      <GlassCard padding="lg" className="flex flex-col gap-4 items-start">
        <h1 className="m-0 font-titulo text-2xl text-texto">Sparring</h1>
        <p className="m-0 text-secundario">Aún no hay un contrato cargado. Sube uno para que la Contraparte busque sus cláusulas débiles.</p>
        <Button variant="primario" className="!text-inverso" onClick={() => ir("upload")}>Cargar contrato</Button>
      </GlassCard>
    );
  }

  const defendidas = sesion.defendidas ?? [];
  const puntajes = Object.values(resultados).map((r) => r.puntaje);
  const promedio = puntajes.length ? Math.round(puntajes.reduce((a, b) => a + b, 0) / puntajes.length) : null;
  const ataqueAbierto = ataques.find((a) => a.n === abierto) ?? null;
  const trabajando = carga === "trabajando";
  const fundamentosSparring = unirFundamentos(
    ...ataques.map((a) => a.fundamentos),
    ...Object.values(resultados).map((r) => r.fundamentos),
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="m-0 font-titulo text-2xl text-texto">Sparring</h1>
          <p className="m-0 mt-1 text-secundario text-kt-base">La Contraparte ataca tu contrato; defiende cada cláusula.</p>
          <ResumenFundamentos fundamentos={fundamentosSparring} className="mt-1.5" />
        </div>
        <Button
          variant="primario"
          className="!text-inverso"
          disabled={trabajando || ataques.length === 0}
          disabledReason="Espera a que lleguen los ataques"
          onClick={() => ir("juicio")}
        >
          Llevar a juicio
        </Button>
      </header>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
        <Kpi
          className="kt-in"
          style={{ animationDelay: "0ms" }}
          label="Ataques recibidos"
          figure={<AnimatedNumber value={ataques.length} duration={450} />}
          sub={trabajando ? "Llegando…" : "Cláusulas atacadas"}
        />
        <Kpi
          className="kt-in"
          style={{ animationDelay: "50ms" }}
          label="Defendidas"
          figure={`${defendidas.length} de ${ataques.length}`}
          sub={`${sesion.perdidas.length} perdidas`}
        />
        <Kpi
          hero
          className="kt-in"
          style={{ animationDelay: "100ms" }}
          label="Puntaje promedio"
          figure={promedio === null ? "—" : <AnimatedNumber value={promedio} duration={650} />}
          sub={promedio === null ? "Aún sin defensas" : "Sobre 100"}
        />
      </div>

      {trabajando && (
        <GlassCard
          padding="md"
          animate
          className="relative overflow-hidden flex flex-wrap items-center justify-between gap-3"
        >
          <FxEscaneo activo={trabajando} tono="danger" opacidad={0.46} />
          <AgentPresence
            state="working"
            size="md"
            name="Contraparte"
            phrase="Buscando cláusulas débiles…"
            className="relative z-[1]"
          />
          <span className="relative z-[1] font-mono text-[11px] uppercase tracking-[0.06em] text-secundario">
            {ataques.length > 0
              ? `${ataques.length} ${ataques.length === 1 ? "ataque detectado" : "ataques detectados"}`
              : "Escaneando cláusulas"}
          </span>
        </GlassCard>
      )}

      {carga === "error" && (
        <Aviso
          tipo="error"
          titulo="No se pudieron generar los ataques"
          detalle="Revisa que el modelo local esté activo e inténtalo de nuevo."
          action={<Button variant="secundario" size="sm" onClick={() => cargar(true)}>Reintentar</Button>}
        />
      )}

      {carga === "listo" && ataques.length === 0 && (
        <GlassCard padding="lg" className="text-secundario">La Contraparte no encontró cláusulas débiles en este contrato.</GlassCard>
      )}

      {carga === "listo" && ataques.length > 0 && defendidas.length === ataques.length && (
        <Aviso
          tipo="éxito"
          titulo="Defendiste todas las cláusulas"
          detalle={sesion.perdidas.length ? `Perdiste ${sesion.perdidas.length}; llegarán al juicio.` : "Ninguna se perdió."}
        />
      )}

      {ataques.length > 0 ? (
        <TablaAtaques
          ataques={ataques}
          clausulas={contrato.clausulas}
          perdidas={sesion.perdidas}
          defendidas={defendidas}
          recientes={recientes}
          onAbrir={setAbierto}
        />
      ) : trabajando ? (
        <div className="flex flex-col gap-2">
          <Skeleton height={44} />
          <Skeleton height={44} />
          <Skeleton height={44} />
        </div>
      ) : null}

      <PanelDefensa
        ataque={ataqueAbierto}
        clausula={contrato.clausulas.find((c) => c.n === abierto)}
        resultado={abierto !== null ? resultados[abierto] : undefined}
        perdida={abierto !== null && sesion.perdidas.includes(abierto)}
        onClose={() => setAbierto(null)}
        onDefender={defender}
      />
    </div>
  );
}
