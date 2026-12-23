import type { Ref } from "react";

import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";
import {
  LANE_HEIGHT,
  stopRect,
} from "@/games/make-24/ui/worlds/world-e/yard-layout";
import { tableHeight } from "@/games/make-24/ui/worlds/world-e/yard-motion";

const SLEEPER_PITCH = 6.25;
const SLEEPER_LENGTH = 23;
const GAUGE = 13;

/** 画面の幅いっぱいに延びる線路。 */
export function Track({ top }: { top: number }) {
  const { sleeper, rail, railLight, shadow } = yardColors;
  return (
    <div
      className="absolute inset-x-0"
      style={{ top: `${top}cqw`, height: `${LANE_HEIGHT}cqw` }}
    >
      <div
        className="absolute inset-x-0"
        style={{
          top: `${(LANE_HEIGHT - SLEEPER_LENGTH) / 2}cqw`,
          height: `${SLEEPER_LENGTH}cqw`,
          backgroundImage: `linear-gradient(90deg, transparent 28%, ${sleeper} 28% 72%, transparent 72%)`,
          backgroundSize: `${SLEEPER_PITCH}cqw 100%`,
          backgroundPosition: "50% 0",
        }}
      />
      {[-1, 1].map((side) => (
        <div
          key={side}
          className="absolute inset-x-0"
          style={{
            top: `${LANE_HEIGHT / 2 + (side * GAUGE) / 2 - 0.7}cqw`,
            height: "2cqw",
            backgroundImage: `linear-gradient(${railLight} 30%, ${rail} 30% 70%, ${shadow} 70%)`,
          }}
        />
      ))}
    </div>
  );
}

/** 線路の終わりの車止め。その先の線路は消える。 */
export function BufferStop({ left, top }: { left: number; top: number }) {
  return (
    <>
      <div
        className="absolute w-screen"
        style={{
          left: `${left + 2}cqw`,
          top: `${top}cqw`,
          height: `${LANE_HEIGHT}cqw`,
          backgroundColor: yardColors.ballast,
        }}
      />
      <div
        className="absolute"
        style={{
          left: `${left}cqw`,
          top: `${top + 5}cqw`,
          width: "5.4cqw",
          height: `${LANE_HEIGHT - 10}cqw`,
          boxShadow: `1.4cqw 1.4cqw 0 ${yardColors.shadow}`,
          backgroundImage: `repeating-linear-gradient(135deg, ${yardColors.ink} 0 2.4cqw, ${yardColors.yellow} 2.4cqw 4.8cqw)`,
        }}
      />
    </>
  );
}

/** 線路の間を横に動いて、列車ごと運ぶ台（トラバーサー）。クリアのときだけ現れる。 */
export function TransferTable({
  top,
  ref,
}: {
  top: number;
  ref: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      className="absolute overflow-hidden opacity-0"
      style={{
        left: `${stopRect.left - 1}cqw`,
        width: `${stopRect.width + 2.5}cqw`,
        top: `${top - 1}cqw`,
        height: `${tableHeight}cqw`,
        backgroundColor: yardColors.deck,
      }}
    >
      <Track top={1} />
      <div
        className="absolute inset-0"
        style={{ border: `1.2cqw solid ${yardColors.steel}` }}
      />
    </div>
  );
}

/** 地面に塗られた線路番号。 */
export function TargetPlate() {
  return (
    <div
      className="absolute top-0 left-0 flex items-center justify-center gap-[1cqw] font-bold leading-none"
      style={{
        width: "39cqw",
        height: `${LANE_HEIGHT}cqw`,
        backgroundColor: yardColors.plate,
        color: yardColors.paint,
        boxShadow: `inset 0 0 0 0.9cqw ${yardColors.plate}, inset 0 0 0 1.7cqw ${yardColors.paint}`,
      }}
    >
      <span className="text-[18.5cqw] tabular-nums">24</span>
      <span className="flex flex-col gap-[0.6cqw] pt-[4.6cqw] text-[5cqw]">
        <span>番</span>
        <span>線</span>
      </span>
    </div>
  );
}

const CORNER = "5cqw";

/** 停止位置の四隅に塗られた白線。列車がちょうど収まる。 */
export function StopMark() {
  const line = `0.9cqw solid ${yardColors.paint}`;
  return (["Left", "Right"] as const).flatMap((side) =>
    (["Top", "Bottom"] as const).map((edge) => (
      <span
        key={side + edge}
        className="absolute"
        style={{
          [side.toLowerCase()]: side === "Left" ? `${stopRect.left}cqw` : 0,
          [edge.toLowerCase()]: 0,
          width: CORNER,
          height: CORNER,
          [`border${side}`]: line,
          [`border${edge}`]: line,
        }}
      />
    )),
  );
}
