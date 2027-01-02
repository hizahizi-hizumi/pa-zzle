import {
  getHeadPoint,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import { matchstickColors } from "@/games/matchstick/ui/matchstick-colors";

type MatchstickFlameProps = {
  pose: StickPose;
  cellIndex: number;
};

/**
 * 頭の中心を原点にした火の形。高さは棒の長さの半分までにする。それより高いと、棒の無い所に棒があるように見える。
 */
const outerPath =
  "M0.01 -0.4C0.02 -0.31 0.12 -0.25 0.12 -0.12A0.12 0.12 0 0 1 -0.12 -0.12C-0.12 -0.2 -0.07 -0.22 -0.05 -0.28C-0.03 -0.32 -0.01 -0.35 0.01 -0.4Z";
const innerPath =
  "M0.01 -0.22C0.02 -0.18 0.06 -0.14 0.06 -0.08A0.06 0.06 0 0 1 -0.06 -0.08C-0.06 -0.13 -0.01 -0.16 0.01 -0.22Z";

/** クリア演出が動かすまでは見えない。動きを減らす設定では、クリア演出の間だけ、動かさずに見せる。 */
export function MatchstickFlame({ pose, cellIndex }: MatchstickFlameProps) {
  const { x, y } = getHeadPoint(pose);
  return (
    <g transform={`translate(${x} ${y})`}>
      <g
        data-matchstick-flame={cellIndex}
        className="opacity-0 motion-reduce:in-data-matchstick-clearing:opacity-100"
      >
        <path d={outerPath} fill={matchstickColors.flame} />
        <path d={innerPath} className="fill-play-touch" />
      </g>
    </g>
  );
}
