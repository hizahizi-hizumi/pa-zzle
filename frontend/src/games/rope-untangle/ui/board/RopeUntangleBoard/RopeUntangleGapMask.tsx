import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  ROPE_UNTANGLE_ROPE_GAP,
  ROPE_UNTANGLE_ROPE_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";

type RopeUntangleGapMaskProps = {
  id: string;
  /** 上を通るロープの、真ん中の線。 */
  upperPaths: readonly string[];
};

/** 揺れたロープが盤の縁から出ても、切り取らない広さ。盤の座標。 */
const MASK_MARGIN = 30;

/** 下のロープを、上のロープの両脇で切る。背景の色で塗って隠すと、斜めの境目の上で色が合わない。 */
export function RopeUntangleGapMask({
  id,
  upperPaths,
}: RopeUntangleGapMaskProps) {
  const area = {
    x: -MASK_MARGIN,
    y: -MASK_MARGIN,
    width: ROPE_UNTANGLE_BOARD_WIDTH + MASK_MARGIN * 2,
    height: ROPE_UNTANGLE_BOARD_HEIGHT + MASK_MARGIN * 2,
  };
  return (
    <mask id={id} maskUnits="userSpaceOnUse" {...area}>
      <rect {...area} fill="white" />
      {upperPaths.map((path) => (
        <path
          key={path}
          d={path}
          fill="none"
          stroke="black"
          strokeWidth={ROPE_UNTANGLE_ROPE_WIDTH + ROPE_UNTANGLE_ROPE_GAP * 2}
        />
      ))}
    </mask>
  );
}
