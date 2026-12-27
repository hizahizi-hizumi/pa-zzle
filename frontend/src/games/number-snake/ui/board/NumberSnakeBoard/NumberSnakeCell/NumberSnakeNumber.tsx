import { playPartStyles } from "@/components/play-part-styles";
import {
  type BoardPoint,
  SHAPE_CELL_SIZE,
} from "@/games/number-snake/ui/board/board-geometry";
import {
  emphasizedScales,
  numberEmphasisTransitionClassName,
} from "@/games/number-snake/ui/board/number-emphasis";
import { cn } from "@/lib/utils";

type NumberSnakeNumberProps = {
  number: number;
  /** 1か最後の数字か。 */
  atEnd: boolean;
  given: boolean;
  separated: boolean;
  nearestToSelected: boolean;
  /** 1匹につながった蛇の胴に載せる所の、マスの中心からのずれ。つながるまでは `null`。 */
  completedOffset: BoardPoint | null;
};

const SINGLE_DIGIT_FONT_SIZE = 36;
/** 2桁の数字も、丸に収める。 */
const DOUBLE_DIGIT_FONT_SIZE = 32;
/** 数字の高さの中心を合わせるためにベースラインを下げる量の、字の大きさに対する割合。 */
const BASELINE_SHIFT_RATIO = 0.355;

/** 丸か蛇の胴に載る数字。親の大きさを1マスとして描く。 */
export function NumberSnakeNumber({
  number,
  atEnd,
  given,
  separated,
  nearestToSelected,
  completedOffset,
}: NumberSnakeNumberProps) {
  const fontSize =
    number < 10 ? SINGLE_DIGIT_FONT_SIZE : DOUBLE_DIGIT_FONT_SIZE;
  const onDarkFace = given || separated;
  const halfCell = SHAPE_CELL_SIZE / 2;

  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span data-number={number} className="absolute inset-0">
        <svg
          data-nearest-to-selected={nearestToSelected || undefined}
          viewBox={`${-halfCell} ${-halfCell} ${SHAPE_CELL_SIZE} ${SHAPE_CELL_SIZE}`}
          className={cn(
            "absolute inset-0 size-full overflow-visible",
            numberEmphasisTransitionClassName,
          )}
          style={{
            scale: nearestToSelected
              ? emphasizedScales[atEnd ? "end" : "middle"].number
              : 1,
          }}
        >
          <text
            y={fontSize * BASELINE_SHIFT_RATIO}
            textAnchor="middle"
            fontSize={fontSize}
            className={cn(
              playPartStyles.own,
              given && "font-semibold",
              (onDarkFace || completedOffset) && "fill-play-touch",
            )}
            data-ink={onDarkFace ? undefined : number}
            data-completed-offset={completedOffset ? number : undefined}
            style={
              completedOffset
                ? {
                    transform: `translate(${completedOffset.x}px, ${completedOffset.y}px)`,
                  }
                : undefined
            }
          >
            {number}
          </text>
        </svg>
      </span>
    </span>
  );
}
