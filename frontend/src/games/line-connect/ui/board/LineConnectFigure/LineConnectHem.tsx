import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";

type LineConnectHemProps = Pick<LineConnectBoard, "width" | "height"> & {
  /** 刺し終えて、逆向きの目でかがり終えたか。 */
  finished: boolean;
};

const HEM_COLOR = "#c3b592";
const FINISHED_HEM_COLOR = "#8f7a4c";
const STITCH_WIDTH = 0.045;

/** 1マスの幅に並ぶ、かがり目の数。 */
const STITCH_COUNT = 4;
const STITCH_INNER = 0.065;
const STITCH_OUTER = 0.165;
const STITCH_CENTER = (STITCH_INNER + STITCH_OUTER) / 2;
const STITCH_LEAN = 0.045;

type HemPiece = {
  /** 左上の角から、縁に沿った長さ。向かい合う2辺ずつを、両回りで右下の角まで数える。 */
  distance: number;
  /** `lean` が 1 なら布の縁のかがり目、-1 なら重ねてとじる逆向きの目。 */
  describe: (lean: 1 | -1) => string;
};

function listHemPieces({
  width,
  height,
}: Pick<LineConnectBoard, "width" | "height">): HemPiece[] {
  function createPiece(
    cell: number,
    startDistance: number,
    describeStitch: (center: number, lean: number) => string,
  ): HemPiece {
    return {
      distance: startDistance + cell,
      describe: (lean) =>
        Array.from({ length: STITCH_COUNT }, (_, stitch) =>
          describeStitch(
            cell + (stitch + 0.5) / STITCH_COUNT,
            lean * STITCH_LEAN,
          ),
        ).join(""),
    };
  }
  const columns = Array.from({ length: width }, (_, column) => column);
  const rows = Array.from({ length: height }, (_, row) => row);
  const corners = [
    { x: 0, y: 0, outX: -1, outY: -1 },
    { x: width, y: 0, outX: 1, outY: -1 },
    { x: 0, y: height, outX: -1, outY: 1 },
    { x: width, y: height, outX: 1, outY: 1 },
  ];
  return [
    ...corners.map(({ x, y, outX, outY }) => ({
      distance: x + y,
      describe(lean: 1 | -1) {
        const centerX = x + outX * STITCH_CENTER;
        const centerY = y + outY * STITCH_CENTER;
        const reachX = outX * lean * STITCH_LEAN;
        const reachY = outY * STITCH_LEAN;
        return `M${centerX - reachX} ${centerY - reachY}L${centerX + reachX} ${centerY + reachY}`;
      },
    })),
    ...columns.flatMap((column) => [
      createPiece(
        column,
        0,
        (x, lean) =>
          `M${x - lean} ${-STITCH_INNER}L${x + lean} ${-STITCH_OUTER}`,
      ),
      createPiece(
        column,
        height,
        (x, lean) =>
          `M${x + lean} ${height + STITCH_INNER}L${x - lean} ${height + STITCH_OUTER}`,
      ),
    ]),
    ...rows.flatMap((row) => [
      createPiece(
        row,
        0,
        (y, lean) =>
          `M${-STITCH_INNER} ${y + lean}L${-STITCH_OUTER} ${y - lean}`,
      ),
      createPiece(
        row,
        width,
        (y, lean) =>
          `M${width + STITCH_INNER} ${y - lean}L${width + STITCH_OUTER} ${y + lean}`,
      ),
    ]),
  ];
}

/** 布の縁のかがり縫い。刺し終えると、濃い糸の逆向きの目を重ねて、1枚の作品としてとじる。 */
export function LineConnectHem({
  width,
  height,
  finished,
}: LineConnectHemProps) {
  const pieces = listHemPieces({ width, height });
  return (
    <g fill="none" strokeWidth={STITCH_WIDTH} strokeLinecap="round">
      <path
        d={pieces.map(({ describe }) => describe(1)).join("")}
        stroke={HEM_COLOR}
      />
      {finished
        ? pieces.map(function renderFinishedPiece({ distance, describe }) {
            const stitches = describe(-1);
            return (
              <path
                key={stitches}
                {...{ [lineConnectFigureParts.clearHem]: "" }}
                data-order={distance / (width + height)}
                d={describe(1) + stitches}
                stroke={FINISHED_HEM_COLOR}
              />
            );
          })
        : null}
    </g>
  );
}
