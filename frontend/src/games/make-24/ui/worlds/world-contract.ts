import type { ComponentType } from "react";

import type { Make24Expression } from "@/games/make-24/puzzle/expression";
import type { Make24Operator } from "@/games/make-24/puzzle/operator";

/** 札1枚。`value` は約分済みの分数で、整数なら `denominator` が 1。 */
export type Make24WorldCard = {
  value: { numerator: number; denominator: number };
  /** そこまでの式。最初の4つの数は `kind: "number"`。木の形が要る世界はこれをたどる。 */
  expression: Make24Expression;
  /** 式の文（例: `(1+11)×2`）。最初の4つの数では `null`。 */
  expressionText: string | null;
  /** 使った最初の数。左から順に並ぶ（例: 1, 11, 2）。 */
  numbers: readonly number[];
};

/** 直前に起きたこと。起きるたびに `id` が増える。世界を開いた時点では `null`。 */
export type Make24WorldEvent = { id: number } & (
  | {
      /** 2枚が1枚になった。できた札は `secondIndex` の場所に残り、`firstIndex` は空く。 */
      type: "merged";
      firstIndex: number;
      secondIndex: number;
      operator: Make24Operator;
      first: Make24WorldCard;
      second: Make24WorldCard;
      result: Make24WorldCard;
    }
  | {
      /** 待ったで1手戻った（1手だけ進めて盤面を戻したときも同じ）。`undone` が、分かれて `first` と `second` に戻った札。 */
      type: "undone";
      firstIndex: number;
      secondIndex: number;
      undone: Make24WorldCard;
      first: Make24WorldCard;
      second: Make24WorldCard;
    }
  /** 盤面を戻す・リセットで、2手以上をまとめて最初の4枚に戻した。 */
  | { type: "restarted" }
  | { type: "divided-by-zero"; firstIndex: number; secondIndex: number }
  /** `card-missing`: 札より先に記号を押した。`last-card`: 最後の1枚になってから押した。 */
  | { type: "refused"; reason: "card-missing" | "last-card" }
);

export type Make24WorldProps = {
  /** 置き場所0〜3の札。合わせて無くなった場所は `null`。 */
  cards: readonly (Make24WorldCard | null)[];
  selection: { cardIndex: number; operator: Make24Operator | null } | null;
  /** 札と記号を押せるか。クリア演出の間は `false`。 */
  enabled: boolean;
  /** 直前に起きたこと。動きは `useWorldEventEffect` で流す。 */
  event: Make24WorldEvent | null;
  /** 1枚だけ残ったが、24ではない。 */
  stuck: boolean;
  /** クリア演出中か。`true` になったら演出を流し、終わったら `onClearComplete` を1回呼ぶ。 */
  clearing: boolean;
  /** 24になった札と、その場所。クリアするまでは `null`。 */
  finished: { card: Make24WorldCard; cardIndex: number } | null;
  reducedMotion: boolean;
  onPressCard: (cardIndex: number) => void;
  onPressOperator: (operator: Make24Operator) => void;
  onClearComplete: () => void;
};

export type Make24World = {
  ground: {
    /** 画面全体の地の色（#rrggbb）。見出しの上の帯とブラウザの上端も、この色になる。 */
    color: string;
    /** 画面の下端の色。省くと `color` と同じ。 */
    bottomColor?: string;
    /** 地が明るいか暗いか。`dark` では見出しの字が明るくなる。 */
    tone: "light" | "dark";
  };
  /** 画面全体の地の絵。操作は受けない。 */
  Backdrop?: ComponentType<Make24WorldProps>;
  /** 目標・札・記号。 */
  Board: ComponentType<Make24WorldProps>;
};
