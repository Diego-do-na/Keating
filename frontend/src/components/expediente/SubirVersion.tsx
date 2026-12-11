import { useRef, useState } from "react";

/** Botón "Subir versión corregida": elige un PDF y delega en onArchivo. */
export function SubirVersion({ onArchivo, deshabilitado }: { onArchivo: (f: File) => Promise<void>; deshabilitado?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");

  async function alElegir(f: File | undefined) {
    if (!f) return;
    setError("");
    setSubiendo(true);
    try {
      await onArchivo(f);
    } catch (e) {
      setError(e instanceof Error ? e.message.slice(0, 160) : "No se pudo subir la versión.");
    } finally {
      setSubiendo(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => alElegir(e.target.files?.[0])} />
      <button type="button" className="ex-btn" disabled={deshabilitado || subiendo} onClick={() => input.current?.click()}>
        {subiendo ? "Subiendo versión…" : "Subir versión corregida"}
      </button>
      {error && <span role="alert" className="ex-razon" style={{ color: "var(--ex-alto)" }}>{error}</span>}
    </>
  );
}
