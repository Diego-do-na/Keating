import type { Riesgo } from "../../api/types";
import { Pill, type PillProps, type PillTone } from "./Pill";

export interface RiesgoPillProps extends Omit<PillProps, "tone" | "children"> {
  riesgo: Riesgo;
}

const RIESGO_MAP: Record<Riesgo, { tone: PillTone; label: string }> = {
  alto: { tone: "danger", label: "ALTO" },
  medio: { tone: "attention", label: "MEDIO" },
  bajo: { tone: "savings", label: "BAJO" },
};

export function RiesgoPill({ riesgo, ...rest }: RiesgoPillProps) {
  const { tone, label } = RIESGO_MAP[riesgo];
  return (
    <Pill tone={tone} {...rest}>
      {label}
    </Pill>
  );
}
