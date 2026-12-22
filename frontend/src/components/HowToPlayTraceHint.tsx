import { ArrowRight } from "lucide-react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintGround,
} from "@/components/HowToPlayPressHint";
import { cn } from "@/lib/utils";

type HowToPlayTraceHintProps = {
  /** なぞる範囲が明るい所と暗い所にまたがるときは `mixed` を渡す。 */
  ground?: HowToPlayPressHintGround | "mixed";
};

const arrowClassNames = {
  theme: "text-muted-foreground",
  light: "text-black/70",
  dark: "text-white/90",
} as const satisfies Record<HowToPlayPressHintGround, string>;

/** 押してから右へなぞる所を、なぞる範囲を囲む枠・押し始める指・向きの矢印で示す。なぞる範囲と同じ大きさの箱に置く。 */
export function HowToPlayTraceHint({
  ground = "theme",
}: HowToPlayTraceHintProps) {
  const tone = ground === "mixed" ? "light" : ground;
  return (
    <span
      aria-hidden="true"
      data-how-to-play-trace-hint={ground}
      className={cn(
        "pointer-events-none absolute inset-0 [container-type:size]",
        // 暗い所に重なる線にも明るい縁を付け、線の色を1つにしたまま読めるようにする。
        ground === "mixed" &&
          "[filter:drop-shadow(0_0_1px_white)_drop-shadow(0_0_1px_white)_drop-shadow(0_0_1px_white)]",
      )}
    >
      <HowToPlayPressHint
        frame="inside"
        outline="slightly-rounded"
        corner="bottom-left"
        ground={tone}
      />
      {/* 単位の中央の中身を隠さないよう、押し始める指と同じ下の縁に沿わせる。 */}
      <span
        className={cn(
          "absolute right-[calc(var(--how-to-play-unit,100cqmin)*0.16)] bottom-[calc(var(--how-to-play-unit,100cqmin)*0.12)] left-[calc(var(--how-to-play-unit,100cqmin)*0.5)] flex h-[calc(var(--how-to-play-unit,100cqmin)*0.24)] items-center",
          arrowClassNames[tone],
        )}
      >
        <span className="h-0.5 flex-1 rounded-full bg-current" />
        <ArrowRight className="-ml-3 size-4 shrink-0" strokeWidth={2.5} />
      </span>
    </span>
  );
}
