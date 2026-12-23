import type { Make24Card } from "@/games/make-24/puzzle/cards";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import {
  getMake24RectStyle,
  make24MoldRect,
} from "@/games/make-24/ui/board/board-geometry";
import { formatMake24CardName } from "@/games/make-24/ui/board/board-names";
import { ExpressionLine } from "@/games/make-24/ui/board/ExpressionLine";
import { MetalBarShape } from "@/games/make-24/ui/board/MetalBarShape";
import { MetalBarSheen } from "@/games/make-24/ui/board/MetalBarSheen";
import { cn } from "@/lib/utils";

type TargetMoldProps = {
  finishedCard: Make24Card | null;
};

const { width, height } = make24MoldRect;
const RECESS = 2.7;
const EXPRESSION_FONT_SIZE = 5.6;
const EXPRESSION_WIDTH = 84;

/**
 * 延べ棒は左右の半分ずつに分けて描く。両端の斜面の幅を保ったまま、鋳型の中で左右へ広げるため。
 * 継ぎ目が透けないよう、半分どうしは中央で少し重ねる。
 */
const goldHalves = [
  { side: "left", edgeClassName: "left-0" },
  { side: "right", edgeClassName: "right-0" },
] as const;

/** `data-gold-*` の要素は完成演出が掴む。 */
export function TargetMold({ finishedCard }: TargetMoldProps) {
  return (
    <div
      className="absolute font-sans"
      style={getMake24RectStyle(make24MoldRect)}
    >
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 size-full overflow-hidden rounded-[1.6cqw]"
      >
        <rect
          className="fill-(--workshop-mold-shaded)"
          width={width}
          height={height}
        />
        <path
          className="fill-(--workshop-mold-lit)"
          d={`M0 ${height}L${RECESS} ${height - RECESS}H${width - RECESS}V${RECESS}L${width} 0V${height}Z`}
        />
        <rect
          className="fill-(--workshop-mold-floor)"
          x={RECESS}
          y={RECESS}
          width={width - RECESS * 2}
          height={height - RECESS * 2}
        />
      </svg>
      <span
        role="img"
        aria-label={`目標の${MAKE_24_TARGET}`}
        className="absolute inset-0 flex items-center justify-center font-bold text-(--workshop-mold-ink) text-[12cqw] tabular-nums leading-none"
      >
        {MAKE_24_TARGET}
      </span>
      {finishedCard && (
        <div
          role="img"
          aria-label={formatMake24CardName(finishedCard)}
          data-gold-lift
          className="absolute inset-0"
        >
          <div
            data-gold-bar
            className="absolute inset-0 overflow-hidden rounded-[1.6cqw]"
          >
            {goldHalves.map(({ side, edgeClassName }) => (
              <span
                key={side}
                className={cn(
                  "absolute inset-y-0 w-[50.5%] overflow-hidden",
                  edgeClassName,
                )}
              >
                <span
                  data-gold-half={side}
                  className={cn("absolute inset-y-0", edgeClassName)}
                  style={{ width: `${width}cqw` }}
                >
                  <MetalBarShape size={make24MoldRect} tone="gold" />
                  <span data-gold-molten className="absolute inset-0 opacity-0">
                    <MetalBarShape size={make24MoldRect} tone="molten" />
                  </span>
                </span>
              </span>
            ))}
            <span data-gold-sheen className="absolute inset-0 origin-left">
              <MetalBarSheen size={make24MoldRect} />
            </span>
            <span
              data-gold-shine
              className="absolute inset-y-0 left-0 w-1/4 -skew-x-12 bg-linear-to-r from-transparent via-white/70 to-transparent opacity-0"
            />
            <span className="absolute inset-0 flex flex-col items-center justify-center gap-[0.9cqw] font-bold text-(--workshop-gold-ink) [text-shadow:0_0.3cqw_0_var(--workshop-ink-edge)]">
              <span
                data-gold-number
                className="text-[9.2cqw] tabular-nums leading-none"
              >
                {MAKE_24_TARGET}
              </span>
              <span data-gold-expression className="flex">
                <ExpressionLine
                  expression={finishedCard.expression}
                  fontSize={EXPRESSION_FONT_SIZE}
                  width={EXPRESSION_WIDTH}
                />
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
