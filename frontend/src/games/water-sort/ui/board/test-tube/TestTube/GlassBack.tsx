import {
  TUBE_BOTTOM_ARC_TOP,
  TUBE_INNER,
  TUBE_RIM,
  TUBE_VIEW_BOX,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";

const { left, right, bottomDepth } = TUBE_INNER;
const GLASS_BACK_PATH = `M${left} ${TUBE_RIM.bottom} V${TUBE_BOTTOM_ARC_TOP} A${(right - left) / 2} ${bottomDepth} 0 0 0 ${right} ${TUBE_BOTTOM_ARC_TOP} V${TUBE_RIM.bottom} Z`;

export function GlassBack() {
  return (
    <svg
      viewBox={TUBE_VIEW_BOX}
      preserveAspectRatio="none"
      className="absolute inset-0 size-full overflow-visible"
      aria-hidden="true"
    >
      <path
        d={GLASS_BACK_PATH}
        // ほかの試験管の前を通るとき、後ろの液が透けて混ざった色に見えないようにする。
        className="fill-[#f3f7f8] dark:fill-[#2e3a3e]"
      />
    </svg>
  );
}
