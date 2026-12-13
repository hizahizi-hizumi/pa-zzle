import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  SOLITAIRE_CARD_ASPECT_RATIO,
  SOLITAIRE_CARD_OFFSET_RATIO,
} from "@/games/solitaire/ui/board/board-geometry";
import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";

/**
 * 遊び方の図の札の幅の決め方。
 * - `example`: ルールと操作の例。スマートフォンでは本番の札（幅 390px の画面で約 50px）と同じ物に見える大きさにし、
 *   PC では盤面を大きく見せる。
 * - `goal`: 入口のゴールの盤面。本番と同じ並び（上の段と7つの列）を置き場所に合わせる。幅は7つの山と間（6 × 4px）と
 *   卓の地の縁（2 × 8px）が置き場所の幅に、高さは上の段と列（配ったときのいちばん長い7枚を重ねた高さ）と間（8px）と
 *   縁（2 × 8px）が、置き場所の高さから見せ直すボタンの段を除いた高さと、層が渡す盤面の大きさの上限に収まる大きさにする。
 *   上限は高さにだけ当てる。高さで札が小さくなっても、卓の地は置き場所の幅いっぱいに広げ、左右の端を文にそろえる。
 * - `flowFrame`: 採点の流れの図のコマ。2つの山の姿2つと矢印1つが面に収まる大きさにし、例の札より大きくしない。
 *   矢印の名前は3文字までの行なので矢印の列に 2.625rem、姿と矢印の間（2 × 8px）と、コマの中の山の間（2 × 4px）と、
 *   詰めた卓の地の縁（4 × 4px）で 40px を取る。
 */
export type SolitaireFigureCardSize = "example" | "goal" | "flowFrame";

const exampleCardWidth =
  "[--solitaire-example-card:--spacing(11)] lg:[--solitaire-example-card:--spacing(18)]";

/** ゴールの盤面の高さの、札の幅に対する比。上の段の札と、いちばん長い列。 */
const goalHeightRatio =
  SOLITAIRE_CARD_ASPECT_RATIO *
  (2 + (goalFigure.columnCardCapacity - 1) * SOLITAIRE_CARD_OFFSET_RATIO);

const figureCardWidths = {
  example: "var(--solitaire-example-card)",
  goal: `min(calc((100cqw - 40px) / 7), calc((min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - 24px) / ${goalHeightRatio}))`,
  flowFrame:
    "min(var(--solitaire-example-card), calc((100cqw - 2.625rem - 40px) / 4))",
} as const satisfies Record<SolitaireFigureCardSize, string>;

type FigureCardSizeScopeProps = {
  size: SolitaireFigureCardSize;
  children: ReactNode;
};

/** 中に置いた図に、札の幅を CSS 変数で渡す。自分では箱を作らず、中の図の並びを変えない。 */
export function FigureCardSizeScope({
  size,
  children,
}: FigureCardSizeScopeProps) {
  return (
    <div
      className={`contents ${exampleCardWidth}`}
      style={
        { "--solitaire-figure-card": figureCardWidths[size] } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
