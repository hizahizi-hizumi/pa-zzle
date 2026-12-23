import type { ComponentType } from "react";

import type { PackingPuzzleFrame } from "@/games/packing-puzzle/puzzle/board";
import type { PackingPuzzleShape } from "@/games/packing-puzzle/puzzle/shape";

/** 長さは px。座標は盤面の部品の左上が原点。`rim` は、枠のマスの外側に描ける縁の幅。 */
export type WorldFrameProps = {
  frame: PackingPuzzleFrame;
  /** 左上のマスの角。 */
  x: number;
  y: number;
  cellPx: number;
  rim: number;
};

export type WorldTrayProps = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type WorldPieceProps = {
  /** 今の向きの形。`cells` は外接する四角の左上からのマス。 */
  shape: PackingPuzzleShape;
  cellPx: number;
  /** 手元の並びの番号（0〜11）。1問の中で見た目が重ならないように使う。 */
  variant: number;
  /** 枠から見た今の向き（0〜3。右に90度ずつ）。絵の上下を持つ物は、形と一緒に回して描く。 */
  rotation: number;
  /** 指かマウスで運んでいる間。 */
  lifted: boolean;
  /** 枠の中に置いてある間。 */
  placed: boolean;
  /** クリアして、全部のピースがはまった後。 */
  cleared: boolean;
  /** `true` の間は、押せる所（形の面）にだけ `pointerEvents: "auto"` を付ける。ほかは `none`。 */
  pressableByShape: boolean;
};

export type WorldCoverProps = WorldFrameProps & {
  /** `true` なら閉まる動きを見せる。`false` なら閉まった姿で描く。 */
  closing: boolean;
};

export type PrototypeWorld = {
  /** 画面全体の地。 */
  Ground: ComponentType;
  /** 枠と底と、始めから入っている物。 */
  Frame: ComponentType<WorldFrameProps>;
  Tray: ComponentType<WorldTrayProps>;
  Piece: ComponentType<WorldPieceProps>;
  /** 完成の場面。クリアの 700ms 後に出て、300ms で閉まり、900ms 見せて結果へ移る。 */
  Cover: ComponentType<WorldCoverProps>;
};
