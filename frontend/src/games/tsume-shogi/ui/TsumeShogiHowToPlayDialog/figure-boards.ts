import type { TsumeShogiProblem } from "@/games/tsume-shogi/problem/problem";
import {
  parseTsumeShogiMoveUsi,
  type TsumeShogiMove,
} from "@/games/tsume-shogi/puzzle/moves";
import {
  createTsumeShogiPosition,
  type TsumeShogiHand,
} from "@/games/tsume-shogi/puzzle/position";
import type { TsumeShogiSelection } from "@/games/tsume-shogi/session/session";

/** 範囲は1筋・一段目を起点とする。 */
export type TsumeShogiFigureCrop = { files: number; ranks: number };

export type TsumeShogiExampleCaption =
  | { kind: "candidates"; judge: "check" | "mate" }
  | { kind: "remaining" }
  | { kind: "interposition" }
  | { kind: "drop"; rule: "double-pawn" | "pawn-drop-mate" | "dead-piece" }
  | { kind: "forced-promotion" }
  | { kind: "none" };

export type TsumeShogiHowToPlayExample = {
  problem: TsumeShogiProblem;
  crop: TsumeShogiFigureCrop;
  preludeTurns: number;
  selection: TsumeShogiSelection | null;
  // 着手できない手も手がかりに含める。
  shownAttacks: readonly TsumeShogiMove[];
  showsPieceBox: boolean;
  showsStatus: boolean;
  caption: TsumeShogiExampleCaption;
};

type ProblemSource = {
  board: string;
  attackerHand: Partial<TsumeShogiHand>;
  mainLine: readonly string[];
};

function createProblem({
  board,
  attackerHand,
  mainLine,
}: ProblemSource): TsumeShogiProblem {
  return {
    initialPosition: createTsumeShogiPosition(board, attackerHand),
    plies: mainLine.length,
    mainLine: mainLine.map(parseTsumeShogiMoveUsi),
  };
}

type ExampleSource = ProblemSource &
  Partial<
    Pick<
      TsumeShogiHowToPlayExample,
      "preludeTurns" | "selection" | "showsPieceBox" | "showsStatus"
    >
  > & {
    crop?: TsumeShogiFigureCrop;
    shownAttacks: readonly string[];
    caption: TsumeShogiExampleCaption;
  };

const cornerCrop: TsumeShogiFigureCrop = { files: 4, ranks: 4 };

/** 2つの盤面を横に並べるため、切り出す幅を絞る。 */
const pairCrop: TsumeShogiFigureCrop = { files: 3, ranks: 4 };

function createExample({
  crop = cornerCrop,
  preludeTurns = 0,
  selection = null,
  showsPieceBox = false,
  showsStatus = false,
  shownAttacks,
  caption,
  ...problem
}: ExampleSource): TsumeShogiHowToPlayExample {
  return {
    problem: createProblem(problem),
    crop,
    preludeTurns,
    selection,
    shownAttacks: shownAttacks.map(parseTsumeShogiMoveUsi),
    showsPieceBox,
    showsStatus,
    caption,
  };
}

/** 王手した金を玉に取らせず逃がすため、角と飛で金を守る局面にする。 */
export const checkRuleExample = createExample({
  board: "9/8k/6G2/5B1R1/9/9/9/9/9",
  attackerHand: { gold: 1 },
  mainLine: ["3c2b", "1b1c", "2b2c"],
  selection: { type: "board", square: { file: 3, rank: 3 } },
  shownAttacks: ["3c3d"],
  caption: { kind: "candidates", judge: "check" },
});

export const mateCountExample = createExample({
  board: "9/8k/9/7G1/9/9/9/9/9",
  attackerHand: { silver: 2 },
  mainLine: ["S*2c", "1b2a", "S*2b"],
  shownAttacks: ["S*2c", "S*2b"],
  showsStatus: true,
  caption: { kind: "remaining" },
});

export const mateRuleExample = createExample({
  board: "9/7k1/9/8G/9/9/9/9/9",
  attackerHand: { gold: 2 },
  mainLine: ["G*2c", "2b3a", "G*3b"],
  preludeTurns: 1,
  selection: { type: "hand", pieceType: "gold" },
  shownAttacks: ["G*3b"],
  showsStatus: true,
  caption: { kind: "candidates", judge: "mate" },
});

export const interpositionExample = createExample({
  board: "6s1k/6+B2/9/9/9/9/9/9/9",
  attackerHand: { gold: 1, lance: 1 },
  mainLine: ["L*1c", "R*1b", "G*2a"],
  shownAttacks: ["L*1c"],
  showsPieceBox: true,
  caption: { kind: "interposition" },
});

/** 打った歩を銀で守り、玉が逃げられる局面を比較の起点にする。 */
const pawnDropSource = {
  crop: pairCrop,
  board: "8k/9/7S1/9/9/9/9/9/9",
  attackerHand: { pawn: 1, gold: 1 },
  mainLine: ["P*1b", "1a2a", "G*2b"],
  shownAttacks: ["P*1b"],
} as const satisfies Omit<ExampleSource, "caption">;

const doublePawnCaption = {
  kind: "drop",
  rule: "double-pawn",
} as const satisfies TsumeShogiExampleCaption;

const pawnDropMateCaption = {
  kind: "drop",
  rule: "pawn-drop-mate",
} as const satisfies TsumeShogiExampleCaption;

export const doublePawnRuleExamples = [
  createExample({ ...pawnDropSource, caption: doublePawnCaption }),
  createExample({
    ...pawnDropSource,
    caption: doublePawnCaption,
    board: "8k/9/7S1/8P/9/9/9/9/9",
    mainLine: ["G*2b"],
  }),
] as const;

/** 右の例だけ銀を追加して玉の逃げ道をふさぎ、打歩詰との違いを作る。 */
export const pawnDropMateRuleExamples = [
  createExample({ ...pawnDropSource, caption: pawnDropMateCaption }),
  createExample({
    ...pawnDropSource,
    caption: pawnDropMateCaption,
    board: "8k/6S2/7S1/9/9/9/9/9/9",
    mainLine: ["G*2b"],
  }),
] as const;

export const forcedPromotionRuleExamples = [
  createExample({
    crop: pairCrop,
    board: "8k/9/7G1/7N1/9/9/9/9/9",
    attackerHand: {},
    mainLine: ["2d1b+"],
    shownAttacks: ["2d1b+"],
    caption: { kind: "forced-promotion" },
  }),
  createExample({
    crop: pairCrop,
    board: "8k/9/7G1/7N1/9/9/9/9/9",
    attackerHand: { knight: 1 },
    mainLine: ["2d1b+"],
    shownAttacks: ["N*1b"],
    caption: { kind: "drop", rule: "dead-piece" },
  }),
] as const;

export const moveOperationExample = createExample({
  board: "9/8k/9/7LG/9/9/9/9/9",
  attackerHand: {},
  mainLine: ["1d2c", "1b2a", "2c2b"],
  shownAttacks: ["1d2c"],
  showsStatus: true,
  caption: { kind: "none" },
});

export const dropOperationExample = createExample({
  board: "9/7k1/9/8+R/9/9/9/9/9",
  attackerHand: { gold: 2 },
  mainLine: ["G*2c", "2b3a", "G*3b"],
  shownAttacks: ["G*2c"],
  showsStatus: true,
  caption: { kind: "none" },
});

/** 成・不成の選択肢が玉を隠さない位置に出るよう、飛の移動元と移動先を選ぶ。 */
export const promotionOperationExample = createExample({
  board: "8k/9/6R2/9/9/9/9/9/9",
  attackerHand: { gold: 1 },
  mainLine: ["3c1c+", "1a2a", "G*2b"],
  shownAttacks: ["3c1c+"],
  showsStatus: true,
  caption: { kind: "none" },
});

export const goalFigure = {
  problem: createProblem({
    board: "8k/9/4R4/9/9/9/9/9/9",
    attackerHand: { gold: 1 },
    mainLine: ["5c1c+", "1a2a", "G*2b"],
  }),
  crop: { files: 5, ranks: 4 },
} as const;
/** 王手した龍を盤に残し、玉と龍が小さなコマに収まる局面で反証を見比べられるようにする。 */
export const wrongCheckFlowFigure = {
  problem: createProblem({
    board: "8k/9/6+R2/9/9/9/9/9/9",
    attackerHand: { silver: 2 },
    mainLine: ["S*2b", "1a1b", "S*2a"],
  }),
  crop: { files: 3, ranks: 3 },
  wrongCheck: parseTsumeShogiMoveUsi("3c3a"),
  continuedCheck: parseTsumeShogiMoveUsi("3a1a"),
  otherWrongCheck: parseTsumeShogiMoveUsi("3c1c"),
} as const;
