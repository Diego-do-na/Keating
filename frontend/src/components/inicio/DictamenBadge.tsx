import type { Dictamen } from "../../expedientes";
import { CLASE_DICTAMEN, ETIQUETA_DICTAMEN } from "./dictamen";

export interface DictamenBadgeProps {
  dictamen: Dictamen;
  analizado: boolean;
  className?: string;
}

export function DictamenBadge({
  dictamen,
  analizado,
  className = "",
}: DictamenBadgeProps) {
  const clasesTono = analizado
    ? CLASE_DICTAMEN[dictamen]
    : "text-tinta-suave border-linea bg-marfil/80";

  const etiqueta = analizado ? ETIQUETA_DICTAMEN[dictamen] : "Sin analizar";

  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-0.5 font-mono text-[10.5px] font-medium tracking-[0.04em] uppercase whitespace-nowrap",
        clasesTono,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full bg-current shrink-0"
      />
      <span>{etiqueta}</span>
    </span>
  );
}
