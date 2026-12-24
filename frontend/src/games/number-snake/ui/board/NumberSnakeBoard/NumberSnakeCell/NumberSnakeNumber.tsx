import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell/NumberSnakeNumber/NumberSnakeEyes";
import { NumberSnakeTongue } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeCell/NumberSnakeNumber/NumberSnakeTongue";

export type NumberSnakeNumberProps = {
  number: number;
  given: boolean;
  separated: boolean;
  /** 選んでいる数字が続く先か。 */
  ringed: boolean;
  /** 前か後ろの数字とつながっているか。つながると、下に敷いた胴に載る。 */
  connected: boolean;
  /** 1はしっぽ、最後の数字は頭。 */
  end: { kind: "tail" | "head"; outwardAngle: number } | null;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

const SPOT_RADIUS = 32;
/** 選んでいる数字が続く先の輪。姿の縁の外に付ける。 */
const RING_WIDTH = 7;
const SINGLE_DIGIT_FONT_SIZE = 44;
/** 2桁の数字も、胴と丸に収める。 */
const DOUBLE_DIGIT_FONT_SIZE = 40;
/** 数字の高さの中心を合わせるためにベースラインを下げる量の、字の大きさに対する割合。 */
const BASELINE_SHIFT_RATIO = 0.352;

const spotPath = `M0 ${-SPOT_RADIUS}A${SPOT_RADIUS} ${SPOT_RADIUS} 0 1 1 0 ${SPOT_RADIUS}A${SPOT_RADIUS} ${SPOT_RADIUS} 0 1 1 0 ${-SPOT_RADIUS}Z`;
/** 胴とほぼ同じ太さから、反った先へ細くなる。 */
const tailPath =
  "M-8 -28C16 -28 30 -10 58 -18C48 8 20 28 -8 28A28 28 0 0 1 -8 -28Z";
/** 張った頬から、丸い鼻先へすぼまる。 */
const headPath =
  "M-10 -36H-4C16 -36 28 -30 38 -21C54 -7 54 7 38 21C28 30 16 36 -4 36H-10A36 36 0 0 1 -10 -36Z";

/** 顔としっぽの先を避けて、数字をつながる側へ寄せる幅。 */
const numberShifts = { head: 11, tail: 6 } as const;

function getOutlinePath(end: NumberSnakeNumberProps["end"]): string {
  if (end === null) {
    return spotPath;
  }
  return end.kind === "head" ? headPath : tailPath;
}

function getSpotFill(separated: boolean, completed: boolean): string {
  if (separated) {
    return "var(--snake-separated)";
  }
  return completed ? "var(--snake-spot-done)" : "var(--snake-spot)";
}

/** 蛇の体に載る数字。親の大きさを1マスとして描き、頭としっぽの先と印は少しはみ出す。 */
export function NumberSnakeNumber({
  number,
  given,
  separated,
  ringed,
  connected,
  end,
  completed,
}: NumberSnakeNumberProps) {
  const outlinePath = getOutlinePath(end);
  const rotation = end ? `rotate(${end.outwardAngle})` : undefined;
  const shift = end ? -numberShifts[end.kind] : 0;
  const radians = ((end?.outwardAngle ?? 0) * Math.PI) / 180;
  const fontSize =
    number < 10 ? SINGLE_DIGIT_FONT_SIZE : DOUBLE_DIGIT_FONT_SIZE;
  const placedInk = separated
    ? "var(--snake-separated-ink)"
    : "var(--snake-body-ink)";

  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span data-number={number} className="absolute inset-0">
        {ringed && (
          <svg
            data-ring=""
            viewBox="-50 -50 100 100"
            className="absolute inset-0 size-full overflow-visible"
          >
            {end ? (
              <path
                d={outlinePath}
                transform={rotation}
                fill="none"
                stroke="var(--snake-ring)"
                strokeWidth={RING_WIDTH * 2}
              />
            ) : (
              <circle
                r={SPOT_RADIUS + RING_WIDTH / 2}
                fill="none"
                stroke="var(--snake-ring)"
                strokeWidth={RING_WIDTH}
              />
            )}
          </svg>
        )}
        <svg
          viewBox="-50 -50 100 100"
          className="absolute inset-0 size-full overflow-visible"
        >
          {given && (
            <g transform={rotation}>
              {end?.kind === "head" && completed && <NumberSnakeTongue />}
              <path
                data-spot=""
                d={outlinePath}
                fill={getSpotFill(separated, completed)}
              />
              {end?.kind === "head" && <NumberSnakeEyes />}
            </g>
          )}
          {!given && (separated || !connected) && (
            <circle
              r={SPOT_RADIUS}
              // 離れた数字を赤くした後も、押すと外れる置いた数字を見分けられるよう、最初からの数字より淡い地にする。
              fill={
                separated ? "var(--snake-separated-soft)" : "var(--snake-body)"
              }
            />
          )}
          <text
            x={shift * Math.cos(radians)}
            y={shift * Math.sin(radians) + fontSize * BASELINE_SHIFT_RATIO}
            textAnchor="middle"
            fontSize={fontSize}
            fill={given ? "var(--snake-spot-ink)" : placedInk}
            className="font-bold font-sans tabular-nums tracking-[-0.04em]"
          >
            {number}
          </text>
        </svg>
      </span>
    </span>
  );
}
