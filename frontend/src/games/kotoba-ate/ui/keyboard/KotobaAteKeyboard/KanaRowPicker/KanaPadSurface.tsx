import { playPartStyles } from "@/components/play-part-styles";
import { kotobaAteKeyColumns } from "@/games/kotoba-ate/ui/keyboard/key-layout";

type KanaPadSurfaceProps = { selectedRowIndex: number };

const ROW_COUNT = kotobaAteKeyColumns.length;
const KANA_COUNT = kotobaAteKeyColumns[0]!.length;
/** 行の段と文字の段の高さの比。 */
const ROW_TABS_HEIGHT = 40;
const KANA_KEYS_HEIGHT = 60;
const BOTTOM = ROW_TABS_HEIGHT + KANA_KEYS_HEIGHT;

const kanaDividersPath = Array.from(
  { length: KANA_COUNT - 1 },
  (_, index) =>
    `M${((index + 1) * ROW_COUNT) / KANA_COUNT} ${ROW_TABS_HEIGHT}V${BOTTOM}`,
).join("");

/** 選んだ行の見出しと文字の段を、ひと続きの面として描く。 */
export function KanaPadSurface({ selectedRowIndex }: KanaPadSurfaceProps) {
  return (
    <>
      <span
        className={`absolute inset-x-0 top-0 h-10 ${playPartStyles.slot}`}
      />
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${ROW_COUNT} ${BOTTOM}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible stroke-play-rule-strong stroke-(length:--border-width-play-rule)"
        strokeLinejoin="round"
      >
        <path
          d={`M${selectedRowIndex} 0h1V${ROW_TABS_HEIGHT}H${ROW_COUNT}V${BOTTOM}H0V${ROW_TABS_HEIGHT}H${selectedRowIndex}z`}
          vectorEffect="non-scaling-stroke"
          className="fill-play-touch"
        />
        <path d={kanaDividersPath} vectorEffect="non-scaling-stroke" />
      </svg>
    </>
  );
}
