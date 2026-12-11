import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import type { InformeIn } from "../../api/types";
import { abrirInformeEnPestana, formatearErrorInforme } from "./htmlInforme";

export type FaseExportacionInforme =
  | "reposo"
  | "cargando"
  | "listo"
  | "bloqueado"
  | "error";

export interface EstadoExportacionInforme {
  fase: FaseExportacionInforme;
  error: string;
  blobUrl: string | null;
  hora: string | null;
  exportar: () => Promise<void>;
  limpiar: () => void;
}

function horaActual(): string {
  return new Date().toLocaleTimeString("es-MX", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function useExportarInforme(
  construirPayload: () => InformeIn | null,
  resetKey?: string | number | null,
): EstadoExportacionInforme {
  const [fase, setFase] = useState<FaseExportacionInforme>("reposo");
  const [error, setError] = useState("");
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);

  const construirRef = useRef(construirPayload);
  construirRef.current = construirPayload;
  const solicitudRef = useRef(0);
  const montadoRef = useRef(true);
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      solicitudRef.current += 1;
    };
  }, []);

  useEffect(() => {
    solicitudRef.current += 1;
    setFase("reposo");
    setError("");
    setHora(null);
  }, [resetKey]);

  const exportar = useCallback(async () => {
    const payload = construirRef.current();
    if (!payload) {
      setError("No hay un contrato activo para generar el informe.");
      setFase("error");
      return;
    }

    const idActual = ++solicitudRef.current;
    setFase("cargando");
    setError("");

    try {
      const respuesta = await api.informe(payload);
      if (!montadoRef.current || solicitudRef.current !== idActual) return;

      if (!respuesta?.html || !respuesta.html.trim()) {
        throw new Error("El servidor devolvió un informe vacío.");
      }

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }

      const { url, abierta } = abrirInformeEnPestana(respuesta.html);
      blobUrlRef.current = url;
      setBlobUrl(url);
      setHora(horaActual());
      setFase(abierta ? "listo" : "bloqueado");
    } catch (err) {
      if (!montadoRef.current || solicitudRef.current !== idActual) return;
      setError(formatearErrorInforme(err));
      setFase("error");
    }
  }, []);

  const limpiar = useCallback(() => {
    setFase("reposo");
    setError("");
  }, []);

  return {
    fase,
    error,
    blobUrl,
    hora,
    exportar,
    limpiar,
  };
}
