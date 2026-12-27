import { BODY_WIDTH } from "@/games/number-snake/ui/board/board-geometry";
import { NumberSnakeEyes } from "@/games/number-snake/ui/board/NumberSnakeBoard/NumberSnakeFigure/NumberSnakeBead/NumberSnakeEyes";
import type {
  BeadEnd,
  NumberBead,
} from "@/games/number-snake/ui/board/NumberSnakeBoard/number-beads";
import {
  emphasizedScales,
  numberEmphasisTransitionClassName,
} from "@/games/number-snake/ui/board/number-emphasis";

type NumberSnakeBeadProps = {
  bead: NumberBead;
  given: boolean;
  /** 続く数字が離れているか。 */
  separated: boolean;
  nearestToSelected: boolean;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
  /** 線の太さの単位。 */
  boardUnit: number;
};

// 形は、マスの中心を原点に、右を向いた姿で描く。
const beadPaths = {
  middle: "M28 0A28 28 0 0 1 -28 0A28 28 0 0 1 28 0Z",
  tail: "M0 -28C18 -28 34 -14 46 0C34 14 18 28 0 28A28 28 0 0 1 0 -28Z",
  head: "M0 -28C13 -28 24 -26 33 -19.5C42 -13 48.5 -8 48.5 0C48.5 8 42 13 33 19.5C24 26 13 28 0 28A28 28 0 0 1 0 -28Z",
} as const satisfies Record<BeadEnd["kind"] | "middle", string>;

/** `beadPaths` の丸の半径。形を変えるときは一緒に変える。 */
const BEAD_RADIUS = 28;

/** 大きくしたしっぽと頭。外の輪が隣の丸や線に掛からないよう、先を短くする。 */
const emphasizedEndPaths = {
  tail: "M0 -28C15 -28 27 -13 37 0C27 13 15 28 0 28A28 28 0 0 1 0 -28Z",
  head: "M0 -28C11 -28 20 -25 27 -18.5C34 -12 37.5 -7 37.5 0C37.5 7 34 12 27 18.5C20 25 11 28 0 28A28 28 0 0 1 0 -28Z",
} as const satisfies Record<BeadEnd["kind"], string>;

/** 1匹になった後の大きさ。頭のほかは、胴の太さに収まるまで縮める。 */
const completedScales = {
  // 曲がり角の胴は角の内側を通るので、マスの中心の丸がはみ出さない大きさにする。
  middle: 0.25,
  tail: BODY_WIDTH / 2 / BEAD_RADIUS,
  head: 1,
} as const satisfies Record<keyof typeof beadPaths, number>;

/** 大きくした数字を、すき間を空けて囲む輪。隣どうしを囲んでも触れない太さにする。 */
const emphasisRings = [
  { color: "var(--play-fixed)", width: 7.5 },
  { color: "var(--play-ground-color)", width: 4.5 },
] as const;

/** 最初から見えている数字は外せないので、面を残して赤い線で囲む。 */
const separatedGivenOutlines = [
  { color: "var(--play-wrong)", widthUnits: 4.6 },
  { color: "var(--play-touch)", widthUnits: 1.5 },
] as const;

function getUnfinishedColor(given: boolean, separated: boolean): string {
  if (given) {
    return "var(--play-fixed)";
  }
  return separated ? "var(--play-wrong)" : "var(--play-touch)";
}

/** 数字を載せる丸。1はしっぽの先、最後の数字は蛇の頭になる。 */
export function NumberSnakeBead({
  bead: { number, center, end },
  given,
  separated,
  nearestToSelected,
  completed,
  boardUnit,
}: NumberSnakeBeadProps) {
  const shape = end?.kind ?? "middle";
  const path =
    end && nearestToSelected ? emphasizedEndPaths[end.kind] : beadPaths[shape];
  const scale = nearestToSelected
    ? emphasizedScales[end ? "end" : "middle"].bead
    : 1;
  const outlined = given && separated;
  const unfinishedColor = getUnfinishedColor(given, separated);
  return (
    <g transform={`translate(${center.x} ${center.y})`}>
      <g
        data-bead={number}
        data-head={shape === "head" || undefined}
        style={{ transformOrigin: "0 0" }}
      >
        <g
          // Chromium では、SVG の要素に `transform` の動きを当てる間、その要素の `scale` が効かないので、動かす要素と分ける。
          className={numberEmphasisTransitionClassName}
          style={{
            scale,
            transformOrigin: "0 0",
          }}
        >
          <g
            data-bead-face={number}
            data-unfinished-color={completed ? unfinishedColor : undefined}
            fill="currentColor"
            style={{
              color: completed ? "var(--snake-completed)" : unfinishedColor,
              transform: `scale(${completed ? completedScales[shape] : 1})`,
              transformOrigin: "0 0",
            }}
          >
            <g transform={end ? `rotate(${end.outwardAngle})` : undefined}>
              {nearestToSelected &&
                !outlined &&
                emphasisRings.map(({ color, width }) => (
                  <path
                    key={color}
                    d={path}
                    stroke={color}
                    strokeWidth={(width * 2) / scale}
                    strokeLinejoin="round"
                  />
                ))}
              {outlined &&
                separatedGivenOutlines.map(({ color, widthUnits }) => (
                  <path
                    key={color}
                    d={path}
                    fill={color}
                    stroke={color}
                    // 大きくした数字でも、囲みの太さはそろえる。
                    strokeWidth={(boardUnit * widthUnits * 2) / scale}
                    strokeLinejoin="round"
                  />
                ))}
              <path d={path} />
              {shape === "head" && (
                <NumberSnakeEyes snoutShortened={nearestToSelected} />
              )}
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}
