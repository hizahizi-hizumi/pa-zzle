import { ArrowLeft, ArrowRight, ChevronUp } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";
import { cn } from "@/lib/utils";

/** 巡る順の図の矢印の向き。押す順は右向き、逆に巡る順を同じ並びの姿で見せるときは左向きにする。 */
type HowToPlayCycleArrowDirection = "right" | "left";

type HowToPlayCycleExampleProps = {
  /** 巡る順に並べる姿の数。 */
  frameCount: number;
  /**
   * 姿1つを、押せない図で描く。`current` は触れる例の今の姿にあたるか。ゲームの図の見た目で示す
   * （外枠を濃くする・外側に輪郭を引くなど）。
   */
  renderFrame: (index: number, current: boolean) => ReactNode;
  /** 姿ごとに、その真下へ添える名前。姿と同じ順に並べる。図だけでは見分けにくい姿があるときに渡す。 */
  frameNames?: readonly string[];
  /** 触れる例の今の姿にあたる姿の番号。どれにもあたらないときは渡さない。 */
  currentFrame?: number;
  arrowDirection: HowToPlayCycleArrowDirection;
  /**
   * 最後の姿から最初の姿へ戻る線を下に引くか。最後に最初の姿を並べ直す図では引かない。
   * 矢じりは、右向きの図では最初の姿の側に、左向きの図では最後の姿の側に付ける。
   */
  returns?: boolean;
  /** 読み上げで、巡る順の図を1枚の絵として伝える言葉（向き・巡る順・今の姿）。 */
  label: string;
  /** 本番の単位1つの触れる例。 */
  example: ReactNode;
};

const arrowIcons = {
  right: ArrowRight,
  left: ArrowLeft,
} as const satisfies Record<HowToPlayCycleArrowDirection, typeof ArrowRight>;

/** 戻る線の矢じりを付ける端。戻った先の姿の側に付ける。 */
const returnArrowheadEnds = {
  right: "first",
  left: "last",
} as const satisfies Record<HowToPlayCycleArrowDirection, "first" | "last">;

// 姿・名前・戻る線のうち、置く段の数だけ行を作る。
const gridRowClassNames: Record<number, string> = {
  1: "grid-rows-1",
  2: "grid-rows-[auto_auto]",
  3: "grid-rows-[auto_auto_auto]",
};

const returnLineClassName =
  "relative mt-2 h-4 self-start border-muted-foreground border-b-2";

/**
 * 戻る線の、格子の1列ぶんの区切り。最初と最後の姿の列では姿の中央から立ち上げ、間の列では下の線だけを引く。
 * 区切りを列ごとに置くので、線の両端は姿の大きさを知らずに姿の中央にそろう。
 */
function renderReturnLineSegment(
  position: "first" | "middle" | "last",
  arrowheadEnd: "first" | "last",
) {
  return (
    <span
      className={cn(
        returnLineClassName,
        position === "first" &&
          "w-1/2 justify-self-end rounded-bl-md border-l-2",
        position === "middle" && "w-full",
        position === "last" &&
          "w-1/2 justify-self-start rounded-br-md border-r-2",
      )}
    >
      {position === arrowheadEnd ? (
        <ChevronUp
          className={cn(
            "absolute -top-3 size-5 text-muted-foreground",
            position === "first" ? "-left-[11px]" : "-right-[11px]",
          )}
          strokeWidth={2.5}
        />
      ) : null}
    </span>
  );
}

/**
 * 操作のタブの、押すたびに単位の姿が巡る順の図と、本番の単位1つの触れる例。
 * 図は姿を向きの矢印でつないで1行に並べ、触れる例はその真下の中央に置く。図は押せない1枚の絵として読み上げる。
 * 姿と矢印を格子の列に並べ、戻る線はその下の段に列ごとに引く。
 */
export function HowToPlayCycleExample({
  frameCount,
  renderFrame,
  frameNames,
  currentFrame,
  arrowDirection,
  returns = false,
  label,
  example,
}: HowToPlayCycleExampleProps) {
  const Arrow = arrowIcons[arrowDirection];
  const arrowheadEnd = returnArrowheadEnds[arrowDirection];
  const lastIndex = frameCount - 1;
  return (
    // 戻る線と下の単位の間を、例の面の上の余白と同じだけ空ける。
    <div className="flex flex-col items-center gap-8">
      <span
        role="img"
        aria-label={label}
        className={cn(
          "inline-grid grid-flow-col items-center",
          gridRowClassNames[
            (frameNames === undefined ? 1 : 2) + (returns ? 1 : 0)
          ],
        )}
      >
        {Array.from({ length: frameCount }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 巡る順の姿は、並び順そのものが識別になる
          <Fragment key={index}>
            {index > 0 ? (
              <>
                <Arrow
                  aria-hidden="true"
                  className="mx-2 size-5 shrink-0 text-muted-foreground"
                  strokeWidth={2.5}
                />
                {frameNames === undefined ? null : <span />}
                {returns
                  ? renderReturnLineSegment("middle", arrowheadEnd)
                  : null}
              </>
            ) : null}
            <span aria-hidden="true" inert className="flex">
              {renderFrame(index, index === currentFrame)}
            </span>
            {frameNames === undefined ? null : (
              <span
                aria-hidden="true"
                className="mt-3 text-center text-supporting"
              >
                {frameNames[index]}
              </span>
            )}
            {returns
              ? renderReturnLineSegment(
                  index === 0
                    ? "first"
                    : index === lastIndex
                      ? "last"
                      : "middle",
                  arrowheadEnd,
                )
              : null}
          </Fragment>
        ))}
      </span>
      <HowToPlayExample figure={example} />
    </div>
  );
}
