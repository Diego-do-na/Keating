import { useCallback, useEffect, useState } from "react";
import { listarExpedientes, suscribirExpedientes } from "./almacen";
import type { Expediente } from "./tipos";

/** Lista viva: se actualiza sola cuando cambia el almacén (aquí o en otra pestaña). */
export function useExpedientes(): { expedientes: Expediente[]; recargar(): void; cargando: boolean } {
  const [expedientes, setExpedientes] = useState<Expediente[]>([]);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(() => {
    listarExpedientes()
      .then(setExpedientes)
      .catch(() => setExpedientes([]))
      .finally(() => setCargando(false));
  }, []);

  useEffect(() => {
    recargar();
    return suscribirExpedientes(recargar);
  }, [recargar]);

  return { expedientes, recargar, cargando };
}
