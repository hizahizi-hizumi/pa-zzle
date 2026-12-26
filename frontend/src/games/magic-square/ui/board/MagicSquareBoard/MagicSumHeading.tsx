import { playPartStyles } from "@/components/play-part-styles";
import { scaleByMagicSquareCell } from "@/games/magic-square/ui/board/board-layout";
import { cn } from "@/lib/utils";

const SUM_FONT_TO_HEADING_RATIO = 24 / 30;
const LABEL_FONT_TO_HEADING_RATIO = 13 / 30;
const LABEL_MIN_FONT_PX = 12;

type MagicSumHeadingProps = {
  headingRatio: number;
  magicSum: number;
  gridColumn: string;
};

export function MagicSumHeading({
  headingRatio,
  magicSum,
  gridColumn,
}: MagicSumHeadingProps) {
  return (
    <div
      className="flex items-center justify-center whitespace-nowrap"
      style={{ gridRow: 1, gridColumn }}
    >
      <span className="sr-only">{`そろえる合計 ${magicSum}`}</span>
      <span
        aria-hidden="true"
        className={cn(
          "relative flex h-full items-baseline gap-[0.54em] px-[0.5em] leading-none",
          playPartStyles.given,
        )}
        style={{
          fontSize: `max(${LABEL_MIN_FONT_PX}px, ${scaleByMagicSquareCell(headingRatio * LABEL_FONT_TO_HEADING_RATIO)})`,
        }}
      >
        <span className="relative font-ui">合計</span>
        {/* 数の上の端を見出しの上の端に合わせ、盤面との間を空ける。 */}
        <span
          data-magic-sum=""
          className="relative font-semibold leading-[0.73]"
          style={{
            fontSize: scaleByMagicSquareCell(
              headingRatio * SUM_FONT_TO_HEADING_RATIO,
            ),
          }}
        >
          {magicSum}
        </span>
      </span>
    </div>
  );
}
