import type { ReactNode } from "react";

import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type { PearlLoopPearlState } from "@/games/pearl-loop/puzzle/pearls";
import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";
import type { PaintSize, TraySize } from "@/games/pearl-loop/ui/trial/paint";

export type TrialPearl = {
  cell: number;
  pearl: PearlLoopPearl;
  center: BoardPoint;
  state: PearlLoopPearlState;
  /** 真珠から糸の出ている向き。長さは 1。 */
  directions: readonly BoardPoint[];
  /** 早く閉じた輪の上にある。 */
  violated: boolean;
};

/** 完成した輪。`cells` と `points` は、輪をたどった順にそろえる。 */
export type TrialLoop = {
  board: PearlLoopBoard;
  cells: readonly number[];
  points: readonly BoardPoint[];
  path: string;
};

/**
 * 1つの世界の絵一式。図形の座標は、マスの一辺を 1 とする。
 * 糸の図形には `data-line` を付け、引いた瞬間の動きで道筋を描き替えられるようにする。
 */
export type TrialWorld = {
  /** 共通の見出しとボタンの文字色を、地の明るさに合わせる。 */
  tone: "light" | "dark";
  groundTop: string;
  groundBottom: string;
  paintGround: (context: CanvasRenderingContext2D, size: PaintSize) => void;
  /** 台の絵が、盤の外へはみ出す幅（px）。 */
  trayBleedPx: number;
  paintTray: (context: CanvasRenderingContext2D, size: TraySize) => void;
  /** 完成の動きで消える、マスの区切り。 */
  paintGrid: (context: CanvasRenderingContext2D, size: TraySize) => void;
  /** 押すと消える所に重ねる、台の色。 */
  veilColor: string;
  renderDefs: () => ReactNode;
  renderThread: (path: string, violated: boolean) => ReactNode;
  renderErasing: (path: string) => ReactNode;
  /** 糸の先に付いて動くもの。右向きに描く。 */
  renderTip: () => ReactNode;
  /** 糸の先の後ろに残る跡。 */
  renderWake: () => ReactNode;
  renderPearl: (pearl: TrialPearl) => ReactNode;
  /** 真珠の上に重ねる、糸の通り方。 */
  renderPassage: (pearl: TrialPearl) => ReactNode;
  renderCross: (center: BoardPoint) => ReactNode;
  renderKnot: (center: BoardPoint) => ReactNode;
  /** `renderTip` の絵が、糸の先から前へ伸びる長さ。盤の端では、はみ出さない大きさに縮める。 */
  tipReach: number;
  /** 引いた糸が、張るまでに横へ振れる幅。 */
  threadSway: number;
  finale: {
    durationMs: number;
    /** 輪の形が変わる世界だけが返す、`elapsedMs` での輪の点。動き始めるまでは `loop.points` をそのまま返す。 */
    createMotion?: (loop: TrialLoop) => (elapsedMs: number) => {
      points: readonly BoardPoint[];
      cornerReach: number;
    };
    renderUnder?: (loop: TrialLoop) => ReactNode;
    renderOnThread?: (loop: TrialLoop) => ReactNode;
    renderOver?: (loop: TrialLoop) => ReactNode;
    /** 盤の外まで広がる動き。見出しの下の画面全体に重ねる。 */
    renderScreen?: () => ReactNode;
  };
};
