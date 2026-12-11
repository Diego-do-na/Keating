import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type SkeletonRadius = "sm" | "md" | "lg" | "full";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  width?: string | number;
  height?: string | number;
  rounded?: SkeletonRadius;
}

const RADIUS_CLASSES: Record<SkeletonRadius, string> = {
  sm: "rounded-kt-sm",
  md: "rounded-kt",
  lg: "rounded-kt-lg",
  full: "rounded-full",
};

export function Skeleton({
  width,
  height,
  rounded = "md",
  className,
  style,
  ...rest
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-surface-muted border border-borde/60",
        RADIUS_CLASSES[rounded],
        className,
      )}
      style={{
        width,
        height,
        animation: "kt-pulse 1.6s ease-in-out infinite",
        ...style,
      }}
      {...rest}
    />
  );
}
