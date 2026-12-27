import { playPartStyles } from "@/components/play-part-styles";
import type { BoardPoint } from "@/games/number-snake/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type NumberSnakeNumberProps = {
  number: number;
  given: boolean;
  separated: boolean;
  offset: BoardPoint;
};

const SINGLE_DIGIT_FONT_SIZE = 44;
/** 2桁の数字も、胴に収める。 */
const DOUBLE_DIGIT_FONT_SIZE = 40;
/** 数字の高さの中心を合わせるためにベースラインを下げる量の、字の大きさに対する割合。 */
const BASELINE_SHIFT_RATIO = 0.355;

function getInkClassName(given: boolean, separated: boolean): string {
  if (separated) {
    return playPartStyles.onFilledFace;
  }
  return given ? "font-sans fill-play-touch" : playPartStyles.own;
}

/** 蛇の体に載る数字。親の大きさを1マスとして描く。 */
export function NumberSnakeNumber({
  number,
  given,
  separated,
  offset,
}: NumberSnakeNumberProps) {
  const fontSize =
    number < 10 ? SINGLE_DIGIT_FONT_SIZE : DOUBLE_DIGIT_FONT_SIZE;

  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span data-number={number} className="absolute inset-0">
        <svg
          viewBox="-50 -50 100 100"
          className="absolute inset-0 size-full overflow-visible"
        >
          <text
            x={offset.x}
            y={offset.y + fontSize * BASELINE_SHIFT_RATIO}
            textAnchor="middle"
            fontSize={fontSize}
            className={cn(
              getInkClassName(given, separated),
              given || separated ? "font-semibold" : "font-medium",
            )}
          >
            {number}
          </text>
        </svg>
      </span>
    </span>
  );
}
