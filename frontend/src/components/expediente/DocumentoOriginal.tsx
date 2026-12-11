import { useEffect, useState } from "react";
import { obtenerPdf } from "../../expedientes/pdf";

/** Visor del PDF original que subió el usuario. */
export function DocumentoOriginal({ id }: { id: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [tipo, setTipo] = useState<string>("");
  const [abierto, setAbierto] = useState(true);

  useEffect(() => {
    let vivo = true;
    let creado: string | null = null;
    obtenerPdf(id).then((b) => {
      if (!vivo || !b) return;
      creado = URL.createObjectURL(b);
      setTipo(b.type);
      setUrl(creado);
    });
    return () => {
      vivo = false;
      if (creado) URL.revokeObjectURL(creado);
    };
  }, [id]);

  if (!url) return null;
  return (
    <section className="ex-seccion kt-vidrio" style={{ borderRadius: 10, padding: "1rem 1.25rem" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <div>
          <div className="ex-etiqueta">Documento original</div>
          <h2 style={{ margin: 0 }}>El PDF que subiste</h2>
        </div>
        <button type="button" className="ex-btn ex-btn-sm" onClick={() => setAbierto((v) => !v)}>
          {abierto ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {abierto &&
        (tipo.includes("pdf") ? (
          <iframe
            title="PDF original del contrato"
            src={url}
            style={{ width: "100%", height: 640, marginTop: 12, border: "1px solid var(--color-linea)", borderRadius: 6, background: "#fff" }}
          />
        ) : (
          <p className="ex-resumen" style={{ marginTop: 12 }}>
            Subiste un archivo de texto; su contenido completo está en la hoja de arriba.
          </p>
        ))}
    </section>
  );
}
