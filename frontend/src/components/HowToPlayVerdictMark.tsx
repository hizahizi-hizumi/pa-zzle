import { Check, X } from "lucide-react";

export type HowToPlayVerdictMarkKind = "allowed" | "disallowed";

export type HowToPlayVerdictMarkPlacement = "line" | "board-halo" | "board-tag";

type HowToPlayVerdictMarkProps = {
  verdict: HowToPlayVerdictMarkKind;
  placement?: HowToPlayVerdictMarkPlacement;
};

const marks = {
  allowed: Check,
  disallowed: X,
} as const satisfies Record<HowToPlayVerdictMarkKind, typeof Check>;

const MARK_STROKE_WIDTH = 2.5;

const HALO_STROKE_WIDTH = 7;

export function HowToPlayVerdictMark({
  verdict,
  placement = "line",
}: HowToPlayVerdictMarkProps) {
  // 記号の読み上げは添える言葉か盤面の読み上げ名に任せる。
  const Mark = marks[verdict];
  if (placement === "line") {
    return (
      <Mark
        aria-hidden
        data-how-to-play-verdict-mark={verdict}
        className="size-4 shrink-0"
        strokeWidth={MARK_STROKE_WIDTH}
      />
    );
  }
  if (placement === "board-halo") {
    return (
      <span
        aria-hidden="true"
        data-how-to-play-verdict-mark={verdict}
        className="relative flex size-full"
      >
        <Mark
          // 盤面の下の線は、記号の周囲だけ地の色の縁取りで隠す。
          className="absolute inset-0 size-full text-background"
          strokeWidth={HALO_STROKE_WIDTH}
        />
        <Mark
          className="absolute inset-0 size-full text-foreground"
          strokeWidth={MARK_STROKE_WIDTH}
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      data-how-to-play-verdict-mark={verdict}
      className="flex size-full items-center justify-center rounded-full bg-background text-foreground ring-1 ring-border"
    >
      <Mark className="size-[70%]" strokeWidth={MARK_STROKE_WIDTH} />
    </span>
  );
}
