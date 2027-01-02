import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { StickPose } from "@/games/matchstick/ui/board/board-geometry";
import { silhouettePath } from "@/games/matchstick/ui/board/matchstick-shape";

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
      {dropPose !== null && (
        // 指の周りでも見分けられるよう、輪郭の線の分だけ、ほかの置き場所より大きく見せる。線が内側にも出ると、中のへこみが埋まって棒に見える。
        <path
          d={silhouettePath}
          transform={getTransform(dropPose)}
          strokeWidth={DROP_OUTLINE_WIDTH_PX}
          className="fill-play-recess stroke-play-line [paint-order:stroke] [vector-effect:non-scaling-stroke]"
        />
      )}
    </>
  );
}
