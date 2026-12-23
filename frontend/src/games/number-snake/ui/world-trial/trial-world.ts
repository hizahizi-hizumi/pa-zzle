import { type ComponentType, type CSSProperties, createContext } from "react";

import type { NumberSnakeLink } from "@/games/number-snake/puzzle/rules";

/** 続けて隣り合った数字の並び。1つだけの数字は `from` と `to` が同じ。 */
export type TrialStrand = { from: number; to: number };

/** 盤面の座標は1マス100の SVG。数字 n のマスの中心は `cells.get(n)` で引く。 */
export type TrialFigureProps = {
  size: number;
  /** 数字から、マスの行・列・中心・最初から見えている数字か・離れて赤くする数字か・輪を付ける数字かを引く。 */
  cells: ReadonlyMap<number, TrialCell>;
  emptyCells: readonly Pick<TrialCell, "row" | "column" | "x" | "y">[];
  links: readonly NumberSnakeLink[];
  strands: readonly TrialStrand[];
  strandLengthByNumber: ReadonlyMap<number, number>;
  /** いちばん新しい操作で置いた数字と、新しくつながった組（小さい方の数字）。開いたときは空。 */
  placedNow: ReadonlySet<number>;
  linkedNow: ReadonlySet<number>;
  /** 1から最後までつながったか。 */
  completed: boolean;
  /** クリアの演出の間か。 */
  clearing: boolean;
};

export type TrialCell = {
  number: number;
  row: number;
  column: number;
  x: number;
  y: number;
  given: boolean;
  separated: boolean;
  ringed: boolean;
};

export type TrialPieceProps = { number: number; selected: boolean };

/** 世界を選ぶための試作の見た目。 */
export type TrialWorld = {
  id: string;
  label: string;
  /** 画面全体の地。見出しの文字が暗い色なので、明るいままにする。 */
  Page: ComponentType;
  /** 盤の外形（角の丸み・影・縁）。盤の大きさは変えない。 */
  boardStyle: CSSProperties;
  Figure: ComponentType<TrialFigureProps>;
  /** 数字の欄の外形と、欄に並ぶ1つ（viewBox 0 0 100 100 の SVG）。 */
  padStyle: CSSProperties;
  Piece: ComponentType<TrialPieceProps>;
  /** クリアの演出が終わるまで。結果へ進む前の間も含める。 */
  clearMs: number;
};

export const TrialWorldContext = createContext<{
  world: TrialWorld | null;
  clearing: boolean;
}>({ world: null, clearing: false });
