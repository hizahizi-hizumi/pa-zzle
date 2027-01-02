import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import {
  getHeadPoint,
  type StickPose,
} from "@/games/matchstick/ui/board/board-geometry";
import {
  HEAD_RADIUS,
  silhouettePath,
} from "@/games/matchstick/ui/board/matchstick-shape";

type MatchstickRecessesProps = {
  /** 動かした棒が、もとあった場所。 */
  tracePoses: readonly StickPose[];
  openPoses: readonly StickPose[];
  /** 引っ張っている棒を、今離したら置く場所。 */
  dropPose: StickPose | null;
};

/** へこみの影の大きさを決める、数字の字の幅。スマートフォンの長い式での大きさ。 */
const REFERENCE_DIGIT_WIDTH_PX = 38;
const DROP_OUTLINE_WIDTH_PX = 3;

function getTransform({ x, y, angle }: StickPose): string {
  return `translate(${x} ${y}) rotate(${angle})`;
}

function getPoseKey({ x, y, angle }: StickPose): string {
  return `${x}:${y}:${angle}`;
}

/** 棒の形にへこませた、棒の入る場所。 */
export function MatchstickRecesses({
  tracePoses,
  openPoses,
  dropPose,
}: MatchstickRecessesProps) {
  const filterId = `matchstick-recess-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const poses = new Map(
    [...tracePoses, ...openPoses].map((pose) => [getPoseKey(pose), pose]),
  );
  return (
    <>
      <PlayRecessFilter
        id={filterId}
        depth="shallow"
        unitsPerPixel={1 / REFERENCE_DIGIT_WIDTH_PX}
      />
      <g filter={`url(#${filterId})`} className="fill-play-recess">
        {[...poses].map(([key, pose]) => (
          <path key={key} d={silhouettePath} transform={getTransform(pose)} />
        ))}
      </g>
      {tracePoses.map((pose) => {
        const { x, y } = getHeadPoint(pose);
        return (
          // 棒を持っている間は、ほかの置ける場所もへこむので、もとの場所だけに頭の跡を付けて見分けられるようにする。
          <ellipse
            key={getPoseKey(pose)}
            rx={HEAD_RADIUS.x}
            ry={HEAD_RADIUS.y}
            transform={`translate(${x} ${y}) rotate(${pose.angle})`}
            className="fill-play-dot"
          />
        );
      })}
      {dropPose !== null && (
        // 指の周りでも見分けられるよう、輪郭の線の分だけ、ほかの置き場所より大きく見せる。
        <path
          d={silhouettePath}
          transform={getTransform(dropPose)}
          strokeWidth={DROP_OUTLINE_WIDTH_PX}
          className="fill-play-recess stroke-play-line [vector-effect:non-scaling-stroke]"
        />
      )}
    </>
  );
}
