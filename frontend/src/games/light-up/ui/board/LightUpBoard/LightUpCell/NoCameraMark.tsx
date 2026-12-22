import { cn } from "@/lib/utils";

type NoCameraMarkProps = { floor: "blind" | "covered" };

const strokeByFloor = {
  blind: "stroke-(--blueprint-mark-blind)",
  covered: "stroke-(--blueprint-mark-covered)",
} as const satisfies Record<NoCameraMarkProps["floor"], string>;

export function NoCameraMark({ floor }: NoCameraMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 size-full",
        strokeByFloor[floor],
      )}
    >
      <path
        d="M39 39 61 61M61 39 39 61"
        strokeWidth={6}
        strokeLinecap="round"
      />
    </svg>
  );
}
