import { MoveHorizontal } from "lucide-react";
import type { ReactNode } from "react";

import { HowToPlayExample } from "@/components/HowToPlayExample";

type HowToPlayAlternationExampleProps = {
  /**
   * 姿1つを、押せない図で描く。`current` は触れる例の今の姿にあたるか。ゲームの図の見た目で示す
   * （外側に輪郭を引くなど）。
   */
  renderFrame: (index: 0 | 1, current: boolean) => ReactNode;
  /** 姿ごとに、その真下へ添える名前。図だけでは見分けにくい姿があるときに渡す。 */
  frameNames?: readonly [string, string];
  /** 触れる例の今の姿にあたる姿の番号。どちらにもあたらないときは `-1`。 */
  currentFrame: number;
  /** 読み上げで、図を1枚の絵として伝える言葉（行き来する姿・今の姿）。 */
  label: string;
  /** 本番の単位1つの触れる例。 */
  example: ReactNode;
};

/**
 * 操作のタブの、押すたびに単位が2つの姿を行き来する図と、本番の単位1つの触れる例。
 * 3つ以上の姿を順に巡るときは `HowToPlayCycleExample` を使う。
 */
export function HowToPlayAlternationExample({
  renderFrame,
  frameNames,
  currentFrame,
  label,
  example,
}: HowToPlayAlternationExampleProps) {
  function renderFrameWithName(index: 0 | 1) {
    return (
      <>
        <span aria-hidden="true" inert className="row-start-1 flex">
          {renderFrame(index, index === currentFrame)}
        </span>
        {frameNames === undefined ? null : (
          <span
            aria-hidden="true"
            className="row-start-2 mt-3 text-center text-supporting"
          >
            {frameNames[index]}
          </span>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col items-center gap-8">
      <span
        role="img"
        aria-label={label}
        className="inline-grid grid-flow-col items-center justify-items-center"
      >
        {renderFrameWithName(0)}
        <MoveHorizontal
          aria-hidden="true"
          className="row-start-1 mx-4 size-6 shrink-0 text-muted-foreground"
          strokeWidth={2.5}
        />
        {renderFrameWithName(1)}
      </span>
      <HowToPlayExample figure={example} />
    </div>
  );
}
