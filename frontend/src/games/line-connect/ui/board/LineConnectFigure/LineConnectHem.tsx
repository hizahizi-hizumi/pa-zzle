import type { LineConnectBoard } from "@/games/line-connect/puzzle/board";
import {
  getLineConnectClothMargin,
  getLineConnectClothUnit,
} from "@/games/line-connect/ui/board/figure-geometry";
import { lineConnectFigureParts } from "@/games/line-connect/ui/board/figure-parts";
import {
  LINE_CONNECT_CLOTH_COLOR,
  mixLineConnectColor,
} from "@/games/line-connect/ui/board/line-colors";

type LineConnectHemProps = Pick<LineConnectBoard, "width" | "height"> & {
  /** 刺し終えて、縁の目の間を縫い閉じたか。 */
  finished: boolean;
};

/** 縁の目の間隔。辺の端から端まで余りなく並ぶように、わずかに伸び縮みする。 */
const STITCH_INTERVAL_UNITS = 9;
/** 間隔のうち、目の長さの割合。 */
const STITCH_RATIO = 0.5;
/** 閉じる目の割合。元の目との間に、目の境が読めるだけの隙間を残す。 */
const CLOSING_STITCH_RATIO = 0.38;

type HemStitch = {
  /** 左上の角から、縁に沿った長さ。向かい合う2辺ずつを、両回りで右下の角まで数える。 */
  distance: number;
  /** 布の縁の目。 */
  open: string;
  /** 刺し終えたときに、次の目との間を閉じる目。 */
  closing: string;
};

function listHemStitches({
  width,
  height,
}: Pick<LineConnectBoard, "width" | "height">): HemStitch[] {
  const unit = getLineConnectClothUnit({ width });
  const offset = getLineConnectClothMargin({ width }) / 2;

  function listSide(
    cellCount: number,
    startDistance: number,
    describe: (start: number, length: number) => string,
  ): HemStitch[] {
    const sideLength = cellCount + offset * 2;
    const stitchCount = Math.round(sideLength / (unit * STITCH_INTERVAL_UNITS));
    const interval = sideLength / stitchCount;
    return Array.from({ length: stitchCount }, function createStitch(_, index) {
      function describeCentered(center: number, ratio: number): string {
        const start = (center - ratio / 2) * interval - offset;
        return describe(
          Number(start.toFixed(3)),
          Number((ratio * interval).toFixed(3)),
        );
      }
      return {
        distance: startDistance + index * interval,
        open: describeCentered(index + 0.5, STITCH_RATIO),
        closing:
          index === stitchCount - 1
            ? ""
            : describeCentered(index + 1, CLOSING_STITCH_RATIO),
      };
    });
  }
  return [
    ...listSide(width, 0, (x, length) => `M${x} ${-offset}h${length}`),
    ...listSide(
      width,
      height,
      (x, length) => `M${x} ${height + offset}h${length}`,
    ),
    ...listSide(height, 0, (y, length) => `M${-offset} ${y}v${length}`),
    ...listSide(
      height,
      width,
      (y, length) => `M${width + offset} ${y}v${length}`,
    ),
  ];
}

/** 布の縁の縫い目。刺し終えると、目の間を濃い糸で縫い閉じて、1枚の作品にする。 */
export function LineConnectHem({
  width,
  height,
  finished,
}: LineConnectHemProps) {
  const unit = getLineConnectClothUnit({ width });
  const stitches = listHemStitches({ width, height });
  return (
    <g fill="none">
      <path
        d={stitches.map(({ open }) => open).join("")}
        stroke={mixLineConnectColor(
          "var(--play-line-color)",
          55,
          LINE_CONNECT_CLOTH_COLOR,
        )}
        strokeWidth={unit}
        strokeLinecap="round"
      />
      {finished
        ? stitches.map(({ distance, open, closing }) => (
            <path
              key={open}
              {...{ [lineConnectFigureParts.clearHem]: "" }}
              data-order={Math.min(distance / (width + height), 1)}
              d={open + closing}
              className="stroke-play-line"
              strokeWidth={unit * 1.8}
            />
          ))
        : null}
    </g>
  );
}
