import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
} from "@/components/HowToPlayPressHint";
import { cn } from "@/lib/utils";

export type HowToPlayTraceHintDirection = "up" | "right" | "down" | "left";

type HowToPlayTraceHintProps = {
  direction?: HowToPlayTraceHintDirection;
};

/** 押し始める指の角と、そこから範囲の縁に沿わせる矢印。 */
const directionLayouts = {
  right: {
    corner: "bottom-left",
    Icon: ArrowRight,
    arrow:
      "right-[calc(var(--how-to-play-unit,100cqmin)*0.16)] bottom-[calc(var(--how-to-play-unit,100cqmin)*0.12)] left-[calc(var(--how-to-play-unit,100cqmin)*0.5)] h-[calc(var(--how-to-play-unit,100cqmin)*0.24)]",
    shaft: "h-0.5",
    head: "-ml-3",
  },
  left: {
    corner: "bottom-right",
    Icon: ArrowLeft,
    arrow:
      "right-[calc(var(--how-to-play-unit,100cqmin)*0.5)] bottom-[calc(var(--how-to-play-unit,100cqmin)*0.12)] left-[calc(var(--how-to-play-unit,100cqmin)*0.16)] h-[calc(var(--how-to-play-unit,100cqmin)*0.24)] flex-row-reverse",
    shaft: "h-0.5",
    head: "-mr-3",
  },
  down: {
    corner: "top-right",
    Icon: ArrowDown,
    arrow:
      "top-[calc(var(--how-to-play-unit,100cqmin)*0.5)] right-[calc(var(--how-to-play-unit,100cqmin)*0.12)] bottom-[calc(var(--how-to-play-unit,100cqmin)*0.16)] w-[calc(var(--how-to-play-unit,100cqmin)*0.24)] flex-col",
    shaft: "w-0.5",
    head: "-mt-3",
  },
  up: {
    corner: "bottom-right",
    Icon: ArrowUp,
    arrow:
      "top-[calc(var(--how-to-play-unit,100cqmin)*0.16)] right-[calc(var(--how-to-play-unit,100cqmin)*0.12)] bottom-[calc(var(--how-to-play-unit,100cqmin)*0.5)] w-[calc(var(--how-to-play-unit,100cqmin)*0.24)] flex-col-reverse",
    shaft: "w-0.5",
    head: "-mb-3",
  },
} as const satisfies Record<
  HowToPlayTraceHintDirection,
  {
    corner: HowToPlayPressHintCorner;
    Icon: typeof ArrowRight;
    arrow: string;
    shaft: string;
    head: string;
  }
>;

/** 押してからなぞる所を、なぞる範囲を囲む枠・押し始める指・向きの矢印で示す。なぞる範囲と同じ大きさの箱に置く。 */
export function HowToPlayTraceHint({
  direction = "right",
}: HowToPlayTraceHintProps) {
  const { corner, Icon, arrow, shaft, head } = directionLayouts[direction];
  return (
    <span
      aria-hidden="true"
      data-how-to-play-trace-hint=""
      className="pointer-events-none absolute inset-0 [container-type:size]"
    >
      <HowToPlayPressHint
        frame="inside"
        outline="slightly-rounded"
        corner={corner}
      />
      {/* 単位の中央の中身を隠さないよう、押し始める指と同じ側の縁に沿わせる。 */}
      <span
        // 濃い面に重なる矢印にも明るい縁を付ける。
        className={cn(
          "absolute flex items-center text-black/75 [filter:drop-shadow(0_0_1px_white)_drop-shadow(0_0_1px_white)_drop-shadow(0_0_1px_white)]",
          arrow,
        )}
      >
        <span className={cn("flex-1 rounded-full bg-current", shaft)} />
        <Icon className={cn("size-4 shrink-0", head)} strokeWidth={2.5} />
      </span>
    </span>
  );
}
