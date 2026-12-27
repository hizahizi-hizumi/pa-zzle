import { playPartStyles } from "@/components/play-part-styles";
import {
  type BoardPoint,
  V,
} from "@/games/number-snake/ui/board/board-geometry";
import { cn } from "@/lib/utils";

type NumberSnakeNumberProps = {
  number: number;
  given: boolean;
  separated: boolean;
  /** 1から最後の数字までつながったか。 */
  completed: boolean;
  marked: boolean;
  offset: BoardPoint;
};

const SINGLE_DIGIT_FONT_SIZE = V === "now" ? 44 : 36;
/** 2桁の数字も、胴に収める。 */
const DOUBLE_DIGIT_FONT_SIZE = V === "now" ? 40 : 32;
/** 数字の高さの中心を合わせるためにベースラインを下げる量の、字の大きさに対する割合。 */
const BASELINE_SHIFT_RATIO = 0.355;

/** 蛇の体に載る数字。親の大きさを1マスとして描く。 */
export function NumberSnakeNumber({
  number,
  given,
  separated,
  completed,
  marked,
  offset,
}: NumberSnakeNumberProps) {
  const fontSize =
    number < 10 ? SINGLE_DIGIT_FONT_SIZE : DOUBLE_DIGIT_FONT_SIZE;

  const onDarkFace = given || separated;

  return (
    <span aria-hidden="true" className="absolute inset-0">
      <span
        data-number={number}
        className="absolute inset-0 transition-[scale] duration-200 motion-reduce:transition-none"
        style={{ scale: marked ? (V === "t" ? 1.5 : 1) : 1 }}
      >
        <svg
          viewBox="-50 -50 100 100"
          className="absolute inset-0 size-full overflow-visible"
        >
          <text
            x={V !== "now" && !completed ? 0 : offset.x}
            y={
              (V !== "now" && !completed ? 0 : offset.y) +
              fontSize * BASELINE_SHIFT_RATIO
            }
            textAnchor="middle"
            fontSize={fontSize}
            className={cn(
              playPartStyles.own,
              given && "font-semibold",
              (onDarkFace || completed) && "fill-play-touch",
            )}
            data-ink={onDarkFace ? undefined : number}
          >
            {number}
          </text>
        </svg>
      </span>
    </span>
  );
}
