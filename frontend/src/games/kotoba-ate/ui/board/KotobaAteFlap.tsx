import type { KotobaAteMark } from "@/games/kotoba-ate/puzzle/rules";
import { kotobaAteFlapMarkAppearances } from "@/games/kotoba-ate/ui/mark-appearance";
import { cn } from "@/lib/utils";

type KotobaAteFlapProps = {
  kana: string;
  mark?: KotobaAteMark;
  tentative?: boolean;
  tone?: "waiting" | "input" | "next";
  label: string;
};

const unmarkedSurfaces = {
  waiting: "bg-[#2a2e33]",
  input: "bg-[#454b54]",
  next: "bg-[#454b54] shadow-[inset_0_-3px_0_#f4f1e8]",
} as const satisfies Record<NonNullable<KotobaAteFlapProps["tone"]>, string>;

export function KotobaAteFlap({
  kana,
  mark,
  tentative = false,
  tone = "waiting",
  label,
}: KotobaAteFlapProps) {
  const appearance =
    mark === undefined ? null : kotobaAteFlapMarkAppearances[mark];
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(
        "relative flex h-(--flap-height) w-(--flap-width) items-center justify-center overflow-hidden rounded-[3px] font-bold font-sans text-[length:calc(var(--flap-height)*0.62)] leading-none",
        appearance?.surface ?? unmarkedSurfaces[tone],
      )}
    >
      {appearance?.disc ? (
        <span
          className={cn(
            "absolute inset-y-[6%] aspect-square rounded-full",
            appearance.disc,
          )}
        />
      ) : null}
      <span
        className={cn(
          "relative",
          appearance?.kana ?? "text-[#f4f1e8]",
          tentative && "opacity-45",
        )}
      >
        {kana}
      </span>
      <span className="absolute inset-x-0 top-1/2 h-px bg-black/35" />
    </span>
  );
}
