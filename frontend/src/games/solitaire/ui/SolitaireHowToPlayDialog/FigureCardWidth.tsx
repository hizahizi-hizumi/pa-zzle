import {
  type CSSProperties,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  SOLITAIRE_CARD_ASPECT_RATIO,
  SOLITAIRE_CARD_OFFSET_RATIO,
} from "@/games/solitaire/ui/board/board-geometry";

/**
 * 遊び方の図の札の幅の決め方。
 * - `example`: ルールと操作の例。スマートフォンでは本番の札（幅 390px の画面で約 50px）と同じ物に見える大きさにし、
 *   PC では盤面を大きく見せる。
 * - `goal`: 入口のゴールの盤面。本番と同じ並び（上の段と7つの列）を置き場所に合わせる。幅は7つの山と間（6 × 4px）と
 *   卓の地の縁（2 × 8px）が置き場所の幅に、高さは上の段と列（札2枚を重ねた高さ）と間（8px）と縁（2 × 8px）が、
 *   置き場所の高さから見せ直すボタンの段を除いた高さと、層が渡す盤面の大きさの上限に収まる大きさにする。
 *   横に長い盤面なので、上限は高さにだけ当てる。
 * - `flowFrame`: 採点の流れの図のコマ。2つの山の姿2つと矢印1つが面に収まる大きさにし、例の札より大きくしない。
 *   矢印の名前は3文字までの行なので矢印の列に 2.625rem、姿と矢印の間（2 × 8px）と、コマの中の山の間（2 × 4px）と、
 *   詰めた卓の地の縁（4 × 4px）で 40px を取る。
 */
export type SolitaireFigureCardSize = "example" | "goal" | "flowFrame";

const exampleCardWidth =
  "[--solitaire-example-card:--spacing(11)] lg:[--solitaire-example-card:--spacing(18)]";

/** ゴールの盤面の高さの、札の幅に対する比。上の段の札と、札2枚を重ねた列。 */
const goalHeightRatio =
  SOLITAIRE_CARD_ASPECT_RATIO * (2 + SOLITAIRE_CARD_OFFSET_RATIO);

const figureCardWidths = {
  example: "var(--solitaire-example-card)",
  goal: `min(calc((100cqw - 40px) / 7), calc((min(var(--how-to-play-goal-board-max, 100cqh), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - 24px) / ${goalHeightRatio}))`,
  flowFrame:
    "min(var(--solitaire-example-card), calc((100cqw - 2.625rem - 40px) / 4))",
} as const satisfies Record<SolitaireFigureCardSize, string>;

/** 中に置いた図に、札の幅を CSS 変数で渡す。自分では箱を作らず、中の図の並びを変えない。 */
export function FigureCardSizeScope({
  size,
  children,
}: {
  size: SolitaireFigureCardSize;
  children: ReactNode;
}) {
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

/** 測れない環境（テストなど）で使う札の幅。スマートフォンの例の札の幅。 */
const FALLBACK_CARD_WIDTH_PX = 44;

type FigureCardWidthProps = {
  /** 測った札の幅（px）で図を描く。 */
  children: (cardWidth: number) => ReactNode;
};

/**
 * 置き場所の `FigureCardSizeScope` が決めた札の幅を測り、その幅で図を描く。盤面の部品は札の幅を数で受けるので、
 * 幅を CSS で決めたまま、場所を取らない見えない物の幅を測って渡す。置き場所のコンテナの幅で決まる大きさも、図を描く所で測る。
 * 描く前に測るので、最初の描画から測った幅で見せる。
 */
export function FigureCardWidth({ children }: FigureCardWidthProps) {
  const probeRef = useRef<HTMLSpanElement>(null);
  const [cardWidth, setCardWidth] = useState(FALLBACK_CARD_WIDTH_PX);

  useLayoutEffect(() => {
    const probe = probeRef.current;
    if (probe === null) {
      return;
    }
    function measure(element: HTMLElement) {
      const width = Math.floor(element.getBoundingClientRect().width);
      if (width > 0) {
        setCardWidth(width);
      }
    }
    measure(probe);
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => measure(probe));
    observer.observe(probe);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span
        ref={probeRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute h-0 w-(--solitaire-figure-card)"
      />
      {children(cardWidth)}
    </>
  );
}
