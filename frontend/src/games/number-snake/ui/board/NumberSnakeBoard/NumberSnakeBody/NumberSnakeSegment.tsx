import {
  BODY_WIDTH,
  getBoardUnit,
} from "@/games/number-snake/ui/board/board-geometry";
import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment/NumberSnakeEyes";
import { NumberSnakeSegmentBody } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment/NumberSnakeSegmentBody";
import { NumberSnakeTongue } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment/NumberSnakeTongue";

/** `separated-` は、続く数字が離れている節。 */
export type SegmentKind = "own" | "given" | "separated-own" | "separated-given";

type NumberSnakeSegmentProps = {
  size: number;
  segment: BodySegment;
  kind: SegmentKind;
  /** この節の縁の上に、胴の色だけを重ねて描く、1つ小さい数字の節。 */
  coveringSegment: BodySegment | null;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

const OUTLINE_WIDTH_UNITS = 1.3;
/** 濃い節の縁は、交わった所で道の境が読めるよう、太くする。 */
const GIVEN_OUTLINE_WIDTH_UNITS = 1.8;

const segmentColors = {
  own: "var(--snake-body)",
  given: "var(--play-fixed)",
  "separated-own": "var(--play-wrong-face)",
  "separated-given": "var(--play-wrong)",
} as const satisfies Record<SegmentKind, string>;

// 頭としっぽは、マスの中心を原点に、右を向いた姿で描く。
const tailPath =
  "M0 -28C18 -28 34 -16 44.5 -4Q48 0 44.5 4C34 16 18 28 0 28A28 28 0 0 1 0 -28Z";
/** 首から張った頬をへて、丸い鼻先へすぼまる。 */
const connectedHeadPath =
  "M-20 -28C-14 -35 -6 -39 4 -37C20 -33 34 -24 43 -15C50 -8 50 8 43 15C34 24 20 33 4 37C-6 39 -14 35 -20 28Z";
const looseHeadPath =
  "M-9 -35C16 -35 32 -25 43 -15C50 -8 50 8 43 15C32 25 16 35 -9 35A35 35 0 0 1 -9 -35Z";

function getEndPath({ end, body }: BodySegment): string | null {
  if (end === null) {
    return null;
  }
  if (end.kind === "tail") {
    return tailPath;
  }
  return body ? connectedHeadPath : looseHeadPath;
}

function getCompletedColor(kind: SegmentKind): string {
  return kind === "given" ? "var(--snake-spot-done)" : "var(--snake-body-done)";
}

/** 蛇の体の、数字1つ分の節。 */
export function NumberSnakeSegment({
  size,
  segment,
  kind,
  coveringSegment,
  completed,
}: NumberSnakeSegmentProps) {
  const { number, center, body, end } = segment;
  const outlineWidth =
    getBoardUnit(size) *
    (kind === "given" ? GIVEN_OUTLINE_WIDTH_UNITS : OUTLINE_WIDTH_UNITS);
  const outlineColor =
    kind === "given" ? "var(--snake-given-outline)" : "var(--play-line-color)";
  const endPath = getEndPath(segment);
  const endTransform =
    end === null
      ? undefined
      : `translate(${center.x} ${center.y}) rotate(${end.outwardAngle})`;
  const headMark = end?.kind === "head" ? { "data-head": "" } : {};

  const faceAttributes = {
    // クリア演出が、この色から完成した色へ替えていく。
    "data-unfinished-color": completed ? segmentColors[kind] : undefined,
    style: { color: completed ? getCompletedColor(kind) : segmentColors[kind] },
  };

  return (
    <g
      data-segment={number}
      data-loose={body === null || undefined}
      style={{ transformOrigin: `${center.x}px ${center.y}px` }}
    >
      <g fill={outlineColor} stroke={outlineColor}>
        <NumberSnakeSegmentBody
          segment={segment}
          layer="outline"
          width={BODY_WIDTH + outlineWidth * 2}
        />
        {endPath !== null && (
          <g transform={endTransform}>
            <g {...headMark}>
              {end?.kind === "head" && completed && <NumberSnakeTongue />}
              <path
                d={endPath}
                strokeWidth={outlineWidth * 2}
                strokeLinejoin="round"
              />
            </g>
          </g>
        )}
      </g>
      <g
        data-face={number}
        fill="currentColor"
        stroke="currentColor"
        {...faceAttributes}
      >
        <NumberSnakeSegmentBody
          segment={segment}
          layer="face"
          width={BODY_WIDTH}
        />
        {endPath !== null && (
          <g transform={endTransform} stroke="none">
            <g {...headMark}>
              <path d={endPath} />
              {end?.kind === "head" && <NumberSnakeEyes />}
            </g>
          </g>
        )}
      </g>
      {coveringSegment?.body && (
        <g data-face={coveringSegment.number} {...faceAttributes}>
          <path
            data-body={coveringSegment.number}
            data-covered-segment={number}
            d={coveringSegment.body.path}
            stroke="currentColor"
            strokeWidth={BODY_WIDTH}
          />
        </g>
      )}
    </g>
  );
}
