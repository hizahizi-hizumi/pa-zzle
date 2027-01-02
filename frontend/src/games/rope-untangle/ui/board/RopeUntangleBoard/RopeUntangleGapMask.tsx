import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
  ROPE_UNTANGLE_ROPE_WIDTH,
  type RopeCurve,
} from "@/games/rope-untangle/puzzle/board-geometry";
import {
  getRopeCurvePath,
  getRopeCurveSectionPath,
} from "@/games/rope-untangle/ui/board/rope-curve";
import {
  listRopeStrands,
  ROPE_CUT_WIDTH,
  type UpperRope,
} from "@/games/rope-untangle/ui/board/rope-gap";
import { cn } from "@/lib/utils";

type RopeUntangleGapMaskProps = {
  id: string;
  lower: RopeCurve;
  /** 上を通るロープ。 */
  uppers: readonly UpperRope[];
};

/** 揺れたロープが盤の縁から出ても、切り取らない広さ。盤の座標。 */
const MASK_MARGIN = 30;

/** 切れ端を、縁のにじみも残さずに隠す太さ。 */
const SCRAP_COVER_WIDTH = ROPE_UNTANGLE_ROPE_WIDTH + 2;

/** 下のロープを、上のロープの両脇で切り、2本の上のロープの間に残る短い切れ端も隠す。背景の色で塗って隠すと、斜めの境目の上で色が合わない。 */
export function RopeUntangleGapMask({
  id,
  lower,
  uppers,
}: RopeUntangleGapMaskProps) {
  const area = {
    x: -MASK_MARGIN,
    y: -MASK_MARGIN,
    width: ROPE_UNTANGLE_BOARD_WIDTH + MASK_MARGIN * 2,
    height: ROPE_UNTANGLE_BOARD_HEIGHT + MASK_MARGIN * 2,
  };
  // 上のロープが入れ替わっても要素の並びを変えない。並べ替えると、濃さをつなぐ途中で止まる。
  const strands = listRopeStrands(lower, uppers).toSorted((one, other) =>
    one.key.localeCompare(other.key),
  );
  return (
    <mask id={id} maskUnits="userSpaceOnUse" {...area}>
      <rect {...area} fill="white" />
      {uppers.map((upper) => (
        <path
          key={upper.id}
          d={getRopeCurvePath(upper.curve)}
          fill="none"
          stroke="black"
          strokeWidth={ROPE_CUT_WIDTH}
        />
      ))}
      {/* ロープが動く間に切れ端の長さが境目をまたいでも、急に消えたり現れたりしないよう、隠さない所にも透明な線を置いて濃さをつなぐ。 */}
      {strands.map(({ key, start, end, isScrap }) => (
        <path
          key={key}
          data-rope-scrap={isScrap}
          d={getRopeCurveSectionPath(lower, start, end)}
          fill="none"
          stroke="black"
          strokeWidth={SCRAP_COVER_WIDTH}
          className={cn(
            "transition-opacity duration-(--duration-fast) motion-reduce:transition-none",
            isScrap ? "opacity-100" : "opacity-0",
          )}
        />
      ))}
    </mask>
  );
}
