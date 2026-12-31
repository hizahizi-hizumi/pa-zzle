import { playPartStyles } from "@/components/play-part-styles";

/** 共通の長さでは、黒いマスの間で付けた所を探しにくいので、少し長くする。 */
const CROSS_PATH = "M38 38 62 62M62 38 38 62";

export function NoCameraMark() {
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      data-clear="vanish"
      className="pointer-events-none absolute inset-0 size-full in-data-completed:opacity-0"
    >
      <path
        d={CROSS_PATH}
        strokeLinecap="round"
        className={playPartStyles.mark}
      />
    </svg>
  );
}
