import type { ReactNode } from "react";

import type { PearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import type { BoardPoint } from "@/games/pearl-loop/ui/board/board-geometry";

/** 完成した輪。`cells` と `points` は、輪をたどった順にそろえる。 */
export type TrialLoop = {
  board: PearlLoopBoard;
  cells: readonly number[];
  points: readonly BoardPoint[];
};

type TrialWorldColors = {
  ground: string;
  /** `null` なら、盤の面を敷かず、マス目に外枠を付けて地に直に置く。 */
  tray: string | null;
  grid: string;
  whitePearl: string;
  blackPearl: string;
  whiteShine: string;
  blackShine: string;
  thread: string;
  /** 糸と読み違えないよう、盤と糸の中間の明るさにする。 */
  cross: string;
  violation: string;
};

type TrialFinale = {
  durationMs: number;
  clearsGrid: boolean;
  /** 決まりに合った真珠の縁を、完成の姿に残す。 */
  keepsRims: boolean;
  /** 輪の形が変わる世界だけが返す、`ratio` が 1 のときの輪の点と、そこへ動く時間。 */
  reshape?: {
    durationMs: number;
    getPoints: (loop: TrialLoop) => readonly BoardPoint[];
  };
  /** 糸が、いちばん下の行から順にこの色へ変わる。 */
  tideColor?: string;
  renderOver?: (loop: TrialLoop) => ReactNode;
};

/** 1つの世界の色と完成の姿。盤面の描き方は、どの世界も同じにする。 */
export type TrialWorld = {
  /** 共通の見出しとボタンの文字色を、地の明るさに合わせる。 */
  tone: "light" | "dark";
  colors: TrialWorldColors;
  /** 画面の下端に接する色。 */
  groundBottom: string;
  /** 盤の外の地に置く飾り。 */
  renderOrnament?: () => ReactNode;
  finale: TrialFinale;
};
