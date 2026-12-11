import { cn } from "./cn";

export interface SegOption<T extends string = string> {
  value: T;
  label: string;
  disabled?: boolean;
  title?: string;
}

export interface SegProps<T extends string = string> {
  options: readonly SegOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

export function Seg<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: SegProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "glass-control inline-flex items-center p-[3px] gap-[2px]",
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            disabled={opt.disabled}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            className={cn(
              "min-h-[28px] px-3 border-0 rounded-[3px] text-[12.5px] leading-none whitespace-nowrap",
              "transition-[background-color,color,box-shadow] duration-150",
              "disabled:opacity-50 disabled:cursor-not-allowed",
              active
                ? "bg-surface text-texto font-semibold shadow-[var(--kt-shadow-sm)]"
                : "bg-transparent text-secundario hover:text-texto",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
