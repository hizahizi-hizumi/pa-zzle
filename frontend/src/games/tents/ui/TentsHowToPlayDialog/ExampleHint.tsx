import type { CSSProperties } from "react";

import {
  HowToPlayPressHint,
  type HowToPlayPressHintGesture,
} from "@/components/HowToPlayPressHint";
import type { TentsLineNumbers } from "@/games/tents/ui/board/board-geometry";
import { CellAreaBox } from "@/games/tents/ui/TentsHowToPlayDialog/CellAreaBox";
import type {
  TentsExampleHint,
  TentsFigureState,
} from "@/games/tents/ui/TentsHowToPlayDialog/figure-boards";

type ExampleHintProps = {
  hint: TentsExampleHint;
  state: TentsFigureState;
  lineNumbers?: TentsLineNumbers;
  gesture?: HowToPlayPressHintGesture;
  /** 組を囲む線の内側に置く。線と重ならないよう、枠を1まわり小さくする。 */
  insideOutline?: boolean;
};

const sweepUnitStyle = {
  "--how-to-play-unit": "var(--tents-figure-cell)",
} as CSSProperties;

/** 枠は単位の1割だけ内側に引かれるので、単位を大きく伝えて、マスの幅の2割だけ内側へ寄せる。 */
const insideOutlineUnitStyle = {
  "--how-to-play-unit": "calc(var(--tents-figure-cell) * 2)",
} as CSSProperties;

export function ExampleHint({
  hint,
  state,
  lineNumbers = "hidden",
  gesture = "press",
  insideOutline = false,
}: ExampleHintProps) {
  const { size } = state.board;
  if (hint.type === "sweep") {
    return (
      <CellAreaBox
        size={size}
        cellIndices={hint.cellIndices}
        lineNumbers={lineNumbers}
      >
        <span
          data-hint-cells={hint.cellIndices.join(",")}
          className="absolute inset-0"
          style={sweepUnitStyle}
        >
          <HowToPlayPressHint
            ground="light"
            outline="square"
            pointer="inside-corner"
            corner="bottom-left"
          />
        </span>
      </CellAreaBox>
    );
  }
  const empty = state.placements[hint.cellIndex] === null;
  return (
    <CellAreaBox
      size={size}
      cellIndices={[hint.cellIndex]}
      lineNumbers={lineNumbers}
    >
      <span
        data-hint-cells={hint.cellIndex}
        className="absolute inset-0"
        style={insideOutline ? insideOutlineUnitStyle : undefined}
      >
        {/* テントや草のあるマスでは、絵を隠さないよう、指を右下の角の外へ半分出して置く。 */}
        <HowToPlayPressHint
          ground="light"
          outline="square"
          pointer={empty ? "center" : "outside-corner"}
          gesture={gesture}
        />
      </span>
    </CellAreaBox>
  );
}
