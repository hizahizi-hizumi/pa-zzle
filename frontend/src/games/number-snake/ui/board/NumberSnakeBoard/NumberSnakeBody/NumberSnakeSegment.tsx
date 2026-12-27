import {
  BODY_WIDTH,
  getBoardUnit,
  V,
} from "@/games/number-snake/ui/board/board-geometry";
import type { BodySegment } from "@/games/number-snake/ui/board/NumberSnakeBoard/body-shape";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment/NumberSnakeEyes";
import { NumberSnakeSegmentBody } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeBody/NumberSnakeSegment/NumberSnakeSegmentBody";

/** `separated-` は、続く数字が離れている節。 */
export type SegmentKind = "own" | "given" | "separated-own" | "separated-given";

type NumberSnakeSegmentProps = {
  size: number;
  segment: BodySegment;
  kind: SegmentKind;
  /** この節の縁の上に、胴の色だけを重ねて描く、1つ小さい数字の節。 */
  coveringSegment: (BodySegment & { kind: SegmentKind }) | null;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
};

type Outline = { color: string; widthUnits: number };

const OUTLINE_WIDTH_UNITS = 1.5;

/** 背景と同じ色の縁は、交わった胴を切り分け、道の境を見せる。 */
const groundOutline: Outline = {
  color: "var(--play-ground-color)",
  widthUnits: OUTLINE_WIDTH_UNITS,
};

const segmentAppearances = {
  own: {
    face: "var(--play-touch)",
    outlines: [
      { color: "var(--play-line-color)", widthUnits: OUTLINE_WIDTH_UNITS },
    ],
  },
  given: { face: "var(--play-fixed)", outlines: [groundOutline] },
  "separated-own": { face: "var(--play-wrong)", outlines: [groundOutline] },
  // 外せない数字は、面を残して赤い線で囲む。
  "separated-given": {
    face: "var(--play-fixed)",
    outlines: [
      { color: "var(--play-wrong)", widthUnits: 4.6 },
      { color: "var(--play-touch)", widthUnits: OUTLINE_WIDTH_UNITS },
    ],
  },
} as const satisfies Record<
  SegmentKind,
  { face: string; outlines: readonly Outline[] }
>;

const COMPLETED_COLOR = "var(--snake-completed)";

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
  if (V !== "now") {
    return "M0 -28C13 -28 24 -26 33 -19.5C42 -13 48.5 -8 48.5 0C48.5 8 42 13 33 19.5C24 26 13 28 0 28Z";
  }
  return body ? connectedHeadPath : looseHeadPath;
}

/** クリア演出が、完成する前の色から完成した色へ替えていく。 */
function getColorAttributes(
  unfinishedColor: string,
  completedColor: string,
  completed: boolean,
) {
  return {
    "data-unfinished-color": completed ? unfinishedColor : undefined,
    style: { color: completed ? completedColor : unfinishedColor },
  };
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
  const { face, outlines } = segmentAppearances[kind];
  const boardUnit = getBoardUnit(size);
  const endPath = getEndPath(segment);
  const endTransform =
    end === null
      ? undefined
      : `translate(${center.x} ${center.y}) rotate(${end.outwardAngle}) scale(${BODY_WIDTH / 56})`;
  const isHead = end?.kind === "head";
  const headMark = isHead ? { "data-head": "" } : {};

  return (
    <g
      data-segment={number}
      data-loose={body === null || undefined}
      style={{ transformOrigin: `${center.x}px ${center.y}px` }}
    >
      {outlines.map(({ color, widthUnits }) => {
        const width = boardUnit * widthUnits;
        return (
          <g
            key={color}
            data-face={number}
            fill="currentColor"
            stroke="currentColor"
            {...getColorAttributes(color, groundOutline.color, completed)}
          >
            <NumberSnakeSegmentBody
              segment={segment}
              layer="outline"
              width={BODY_WIDTH + width * 2}
            />
            {endPath !== null && (
              <g transform={endTransform}>
                <g {...headMark}>
                  <path
                    d={endPath}
                    strokeWidth={width * 2}
                    strokeLinejoin="round"
                  />
                  {isHead && <NumberSnakeEyes outlineWidth={width} />}
                </g>
              </g>
            )}
          </g>
        );
      })}
      <g
        data-face={number}
        fill="currentColor"
        stroke="currentColor"
        {...getColorAttributes(face, COMPLETED_COLOR, completed)}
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
              {isHead && <NumberSnakeEyes />}
            </g>
          </g>
        )}
      </g>
      {coveringSegment?.body && (
        <g
          data-face={coveringSegment.number}
          {...getColorAttributes(
            coveringSegment.kind === kind ? face : "transparent",
            COMPLETED_COLOR,
            completed,
          )}
        >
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
