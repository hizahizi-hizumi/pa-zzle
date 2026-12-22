import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";

/**
 * 駒に一時的に重ねる合図。チュートリアルで、次に動かす駒と、手の結果を盤面の上で返すのに使う。
 * - `pointer`: 次に動かす駒を指す、押すしぐさの指。`swipe` は動かす向きまで示すとき、`outlined` は駒に輪郭も付けるか。`recallId` は
 *   印の無い所を触られるたびに変え、印へ目を向けさせる。触られていなければ `null`。
 * - `acknowledgement`: 手順どおりに動かし終えたことに、その瞬間だけ控えめに応える。`id` が変わるとやり直す。
 */
export type HakoiriMusumePieceCue =
  | {
      pieceIndex: number;
      kind: "pointer";
      swipe?: HakoiriMusumeDirection;
      outlined: boolean;
      recallId: number | null;
    }
  | { pieceIndex: number; kind: "acknowledgement"; id: number };

/** 動かす駒の着く所に付ける輪郭。`recallId` は `HakoiriMusumePieceCue` と同じ。 */
export type HakoiriMusumeTargetCue = { cell: number; recallId: number | null };
