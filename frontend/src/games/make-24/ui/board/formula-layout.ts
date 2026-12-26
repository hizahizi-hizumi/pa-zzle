import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";

/** 1字ごとに取る枠の幅。`font-sans` は端末の標準の書体で描き、字の幅が端末で違うので、Inter の字の幅に決めて枠の中央に字を置く。 */
const GLYPH_WIDTHS_EM: Readonly<Record<string, number>> = {
  "0": 0.646,
  "1": 0.415,
  "2": 0.616,
  "3": 0.627,
  "4": 0.656,
  "5": 0.603,
  "6": 0.63,
  "7": 0.571,
  "8": 0.629,
  "9": 0.63,
  "(": 0.369,
  ")": 0.369,
};
const OPERATOR_WIDTH_EM = 0.667;
/** 入力位置の線が隣の字に触れないための、字と字の間の空き。線を動かしても字がずれないよう、いつも空けておく。 */
const TOKEN_GAP_EM = 0.065;
/** 記号の無い所で並んだ数を、1つの数に見せないための空き。 */
const ADJACENT_NUMBER_GAP_EM = 0.28;

/** 用紙の幅。用紙の上の大きさと位置は、この幅のときの px で決める。 */
export const FORMULA_PAPER_WIDTH = 345;
export const FORMULA_PAPER_COLUMN_COUNT = 15;
export const FORMULA_PAPER_CELL =
  FORMULA_PAPER_WIDTH / FORMULA_PAPER_COLUMN_COUNT;
export const FORMULA_ROW_WIDTH = FORMULA_PAPER_WIDTH - FORMULA_PAPER_CELL * 2;
const MAX_FORMULA_FONT_SIZE = 46;

/** 式の段・答えの段の方眼の行数と、字を乗せる線の、それぞれの段の上からの行数。 */
export const formulaPaperRows = {
  // 結果へ移るとき、画面を切り抜くピースの上の辺のくぼみが用紙に掛かるので、式をくぼみの下に置く。
  play: { formula: 7, formulaBaseline: 6, answer: 5, answerBaseline: 3 },
  figure: { formula: 4, formulaBaseline: 3, answer: 3, answerBaseline: 2 },
} as const;

export type FormulaPaperLayout = keyof typeof formulaPaperRows;

export function getFormulaPaperHeight(layout: FormulaPaperLayout): number {
  const { formula, answer } = formulaPaperRows[layout];
  return (formula + answer) * FORMULA_PAPER_CELL;
}

/** 用紙の幅を100cqwとしたときの長さ。 */
export function toFormulaPaperLength(size: number): string {
  return `calc(${size} * 100cqw / ${FORMULA_PAPER_WIDTH})`;
}

/** かっこが3組以上の式だけ字を縮める。1字ごとに大きさを変えないよう、2組までの幅に足す分を段階で持つ。 */
const extraRowCapacitiesEm = [0, 0.9, 2.7] as const;

export type FormulaGlyph = {
  text: string;
  /** `pending` は打ちかけの数字、`supplied` は末尾に補って見せる閉じかっこ。 */
  tone: "written" | "pending" | "supplied";
  tokenIndex: number | null;
  widthEm: number;
  gapBeforeEm: number;
};

function measureTextEm(text: string): number {
  return [...text].reduce(
    (width, character) =>
      width + (GLYPH_WIDTHS_EM[character] ?? OPERATOR_WIDTH_EM),
    0,
  );
}

function createTokenGlyph(
  token: Make24FormulaToken,
): Pick<FormulaGlyph, "text" | "widthEm"> {
  switch (token.kind) {
    case "number": {
      const text = String(token.value);
      return { text, widthEm: measureTextEm(text) };
    }
    case "operator":
      return {
        text: make24OperatorSymbols[token.operator],
        widthEm: OPERATOR_WIDTH_EM,
      };
    case "open":
      return { text: "(", widthEm: measureTextEm("(") };
    case "close":
      return { text: ")", widthEm: measureTextEm(")") };
  }
}

export function listFormulaGlyphs(
  { tokens, caret }: Make24Formula,
  suppliedCloseCount: number,
  pendingDigits: string | null,
): FormulaGlyph[] {
  function getGapBeforeEm(tokenIndex: number): number {
    const previous = tokens[tokenIndex - 1];
    if (!previous) {
      return 0;
    }
    return previous.kind === "number" && tokens[tokenIndex]?.kind === "number"
      ? ADJACENT_NUMBER_GAP_EM
      : TOKEN_GAP_EM;
  }

  const written = tokens.map(
    (token, tokenIndex): FormulaGlyph => ({
      ...createTokenGlyph(token),
      tone: "written",
      tokenIndex,
      gapBeforeEm: getGapBeforeEm(tokenIndex),
    }),
  );
  const supplied = Array.from(
    { length: suppliedCloseCount },
    (_, index): FormulaGlyph => ({
      ...createTokenGlyph({ kind: "close" }),
      tone: "supplied",
      tokenIndex: tokens.length + index,
      gapBeforeEm: TOKEN_GAP_EM,
    }),
  );
  const pending: FormulaGlyph[] =
    pendingDigits === null
      ? []
      : [
          {
            text: pendingDigits,
            tone: "pending",
            tokenIndex: null,
            widthEm: measureTextEm(pendingDigits),
            gapBeforeEm: caret === 0 ? 0 : TOKEN_GAP_EM,
          },
        ];
  return [...written, ...supplied].toSpliced(caret, 0, ...pending);
}

export function measureFormulaGlyphsEm(
  glyphs: readonly FormulaGlyph[],
): number {
  return glyphs.reduce(
    (width, { widthEm, gapBeforeEm }) => width + widthEm + gapBeforeEm,
    0,
  );
}

/** 式の `start` から `end` の手前までの字が占める所。 */
export function getFormulaGlyphRangeEm(
  glyphs: readonly FormulaGlyph[],
  start: number,
  end: number,
): { leftEm: number; widthEm: number } {
  const gapBeforeEm = glyphs[start]?.gapBeforeEm ?? 0;
  return {
    leftEm: measureFormulaGlyphsEm(glyphs.slice(0, start)) + gapBeforeEm,
    widthEm: measureFormulaGlyphsEm(glyphs.slice(start, end)) - gapBeforeEm,
  };
}

/** 入力位置の線を置く、字の端からの隔たり。前の字との空きの真ん中に置く。 */
export function getFormulaCaretOffsetEm(gapBeforeEm: number): number {
  return Math.max(gapBeforeEm, TOKEN_GAP_EM) / 2;
}

/** 印を付ける字のうち、続く字を1本の線にまとめた範囲。 */
export function listFlawedGlyphRanges(
  glyphs: readonly FormulaGlyph[],
  flawedTokenIndexes: readonly number[],
): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = [];
  for (const [index, { tokenIndex }] of glyphs.entries()) {
    if (tokenIndex === null || !flawedTokenIndexes.includes(tokenIndex)) {
      continue;
    }
    const last = ranges.at(-1);
    if (last?.end === index) {
      last.end = index + 1;
    } else {
      ranges.push({ start: index, end: index + 1 });
    }
  }
  return ranges;
}

/** 4つの数・記号3つ・かっこ2組の式の幅。 */
function measureFullRowEm(numbers: readonly number[]): number {
  return measureFormulaGlyphsEm(
    listFormulaGlyphs(
      {
        tokens: [
          { kind: "open" },
          { kind: "open" },
          ...numbers.flatMap((value, cardIndex): Make24FormulaToken[] => [
            ...(cardIndex === 0
              ? []
              : [{ kind: "operator", operator: "add" } as const]),
            { kind: "number", cardIndex, value },
          ]),
          { kind: "close" },
          { kind: "close" },
        ],
        caret: 0,
      },
      0,
      null,
    ),
  );
}

export function getFormulaFontSize(
  numbers: readonly number[],
  glyphs: readonly FormulaGlyph[],
): number {
  const fullRowWidth = measureFullRowEm(numbers);
  const rowWidth = measureFormulaGlyphsEm(glyphs);
  const capacity =
    extraRowCapacitiesEm
      .map((extra) => fullRowWidth + extra)
      .find((candidate) => rowWidth <= candidate) ?? rowWidth;
  return Math.min(MAX_FORMULA_FONT_SIZE, FORMULA_ROW_WIDTH / capacity);
}

/** 字の並びの左右の端から、`x` にいちばん近い入力位置を選ぶ。 */
export function findNearestFormulaCaret(
  tokenRects: readonly { left: number; right: number }[],
  x: number,
): number {
  return tokenRects.filter(({ left, right }) => x > (left + right) / 2).length;
}
