import type { Ref } from "react";
import { WorldNumber } from "@/games/make-24/ui/worlds/WorldNumber";
import type { Make24WorldCard } from "@/games/make-24/ui/worlds/world-contract";
import { OperatorGlyph } from "@/games/make-24/ui/worlds/world-e/OperatorGlyph";
import { yardColors } from "@/games/make-24/ui/worlds/world-e/yard-colors";
import {
  type ConsistPart,
  deckRect,
  getConsist,
  LANE_HEIGHT,
  toYardStyle,
} from "@/games/make-24/ui/worlds/world-e/yard-layout";

export type TrainState = "idle" | "selected" | "rest";

type TrainProps = {
  card: Make24WorldCard;
  state: TrainState;
  /** 前照灯。出発の合図で点く。 */
  lit?: boolean;
  leadRef?: Ref<HTMLDivElement>;
  consistRef?: Ref<HTMLDivElement>;
};

const SMALL_HEIGHT = 9.6;
const LINK_HEIGHT = 7;
const COUPLER = 1.6;
const NOSE = "polygon(0 0, 94% 0, 100% 12%, 100% 88%, 94% 100%, 0 100%)";

const colors = yardColors;

function getPaint(state: TrainState) {
  return state === "rest"
    ? {
        lit: colors.restLit,
        shade: colors.restShade,
        seam: colors.restSeam,
        frame: colors.restFrame,
      }
    : {
        lit: colors.roofLit,
        shade: colors.roofShade,
        seam: colors.roofSeam,
        frame: colors.frame,
      };
}

function Coupler({ side, color }: { side: "left" | "right"; color: string }) {
  return (
    <span
      className="absolute"
      style={{
        [side]: 0,
        top: `${LANE_HEIGHT / 2 - 2.6}cqw`,
        width: `${COUPLER + 1}cqw`,
        height: "5.2cqw",
        backgroundColor: color,
        clipPath:
          side === "right"
            ? "polygon(0 25%, 45% 25%, 45% 0, 100% 0, 100% 42%, 72% 42%, 72% 100%, 45% 100%, 45% 75%, 0 75%)"
            : "polygon(100% 75%, 55% 75%, 55% 100%, 0 100%, 0 58%, 28% 58%, 28% 0, 55% 0, 55% 25%, 100% 25%)",
      }}
    />
  );
}

/** 使い終わって荷台に載った車両と、その間の連結部。塗装の色を抜いて、使える貨車と分ける。 */
function ConsistPiece({
  part,
  fontSize,
}: {
  part: ConsistPart;
  fontSize: number;
}) {
  const wagon = part.kind === "wagon";
  const height = wagon ? SMALL_HEIGHT : LINK_HEIGHT;
  return (
    <span
      className="absolute flex items-center justify-center font-bold tabular-nums leading-none"
      style={{
        left: `${part.left}cqw`,
        top: `${deckRect.top + (deckRect.height - height) / 2}cqw`,
        width: `${part.width}cqw`,
        height: `${height}cqw`,
        fontSize: `${fontSize}cqw`,
        ...(wagon
          ? {
              color: colors.ink,
              backgroundImage: `linear-gradient(${colors.usedLit} 50%, ${colors.usedShade} 50%)`,
              borderRadius: "0.6cqw",
            }
          : { color: colors.paint }),
      }}
    >
      {part.kind === "operator" ? (
        <OperatorGlyph symbol={part.text} size={`${fontSize * 0.56}cqw`} />
      ) : (
        part.text
      )}
    </span>
  );
}

function Cab({ lit }: { lit: boolean }) {
  return (
    <>
      <span
        className="absolute"
        style={{
          right: "2.4cqw",
          top: "3.6cqw",
          width: "2.6cqw",
          height: `${deckRect.top - 6}cqw`,
          backgroundColor: colors.ink,
        }}
      />
      {[17, 72].map((top) => (
        <span
          key={top}
          className="absolute"
          style={{
            right: `${COUPLER + 0.2}cqw`,
            top: `${top}%`,
            width: "1.3cqw",
            height: "11%",
            backgroundColor: lit ? colors.headlight : colors.railLight,
          }}
        />
      ))}
    </>
  );
}

/**
 * 数を屋根に書いた車両。合わせてできた数は先頭車になり、使った数の車両を荷台に連ねて運ぶ。
 * 荷台の車両は、左から順に式として読める。
 */
export function Train({
  card,
  state,
  lit = false,
  leadRef,
  consistRef,
}: TrainProps) {
  const consist = getConsist(card);
  const paint = getPaint(state);
  const selected = state === "selected";
  const frame = selected ? colors.yellow : paint.frame;
  const border = selected ? 1.5 : 0.7;
  const shape = consist ? { clipPath: NOSE } : { borderRadius: "1cqw" };
  // 棟の上側が日なた、下側が日かげ。先頭車の屋根は荷台の手前で終わる。
  const ridge = consist ? deckRect.top / 2 : LANE_HEIGHT / 2;
  const seams = consist
    ? [{ left: "3.4cqw" }]
    : [
        { left: "2.8cqw" },
        { left: "5.6cqw" },
        { right: "2.8cqw" },
        { right: "5.6cqw" },
      ];
  const integral = card.value.denominator === 1;
  const numberSize = consist ? (integral ? 17 : 14.5) : 18.5;
  const body = { left: `${COUPLER}cqw`, right: `${COUPLER}cqw` };
  return (
    <div ref={leadRef} className="absolute inset-0">
      <span
        className="absolute inset-y-0"
        style={{
          ...body,
          translate: "2.4cqw 2.4cqw",
          backgroundColor: colors.shadow,
          ...shape,
        }}
      />
      <Coupler side="left" color={frame} />
      <Coupler side="right" color={frame} />
      <span
        className="absolute inset-y-0"
        style={{ ...body, backgroundColor: frame, ...shape }}
      />
      <span
        className="absolute"
        style={{
          left: `${COUPLER + border}cqw`,
          right: `${COUPLER + border}cqw`,
          top: `${border}cqw`,
          bottom: `${border}cqw`,
          backgroundImage: `linear-gradient(${paint.lit} ${ridge - border}cqw, ${paint.shade} ${ridge - border}cqw)`,
          ...(consist ? shape : { borderRadius: "0.5cqw" }),
        }}
      >
        {seams.map((side) => (
          <span
            key={JSON.stringify(side)}
            className="absolute inset-y-0"
            style={{ ...side, width: "0.6cqw", backgroundColor: paint.seam }}
          />
        ))}
      </span>
      {consist && (
        <>
          <Cab lit={lit} />
          <span
            className="absolute"
            style={{ ...toYardStyle(deckRect), backgroundColor: paint.frame }}
          />
          <div ref={consistRef} className="absolute inset-0">
            {consist.parts.map((part) => (
              <ConsistPiece
                key={part.left}
                part={part}
                fontSize={consist.fontSize}
              />
            ))}
          </div>
        </>
      )}
      <span
        className="absolute inset-x-0 top-0 flex items-center justify-center font-bold leading-none"
        style={{
          height: `${consist ? deckRect.top + 0.6 : LANE_HEIGHT}cqw`,
          fontSize: `${numberSize}cqw`,
          color: colors.paint,
        }}
      >
        <WorldNumber value={card.value} maxWidthEm={consist ? 1.95 : 2} />
      </span>
    </div>
  );
}
