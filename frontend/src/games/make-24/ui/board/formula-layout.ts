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
const TOKEN_GAP_EM = 0.11;
/** 記号の無い所で並んだ数を、1つの数に見せないための空き。 */
const ADJACENT_NUMBER_GAP_EM = 0.32;

/** 式と答えの段を合わせた式の面の幅。式の面の上の大きさと位置は、この幅のときの px で決める。 */
export const FORMULA_PANEL_WIDTH = 345;
const FORMULA_ROW_WIDTH = 317;
const MAX_FORMULA_FONT_SIZE = 60;

/** 式の面の高さと、式・線・目標を置く高さ。字は、数字の高さの真ん中で決める。 */
export const formulaPanelGeometry = {
  formulaCenter: 38,
  line: 86,
  targetCenter: 121,
  height: 150,
} as const;

/** 式の面の幅を100cqwとしたときの長さ。 */
export function toFormulaPanelLength(size: number): string {
  return `calc(${size} * 100cqw / ${FORMULA_PANEL_WIDTH})`;
}

/** 1字ごとに大きさを変えないよう、4つの数を使い切った式に、かっこを何組足したかの段階で字を縮める。 */
const parenthesisPairSteps = [0, 1, 2, 3, 5] as const;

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

const PARENTHESIS_PAIR_WIDTH_EM = 2 * (measureTextEm("(") + TOKEN_GAP_EM);

/** 4つの数と記号3つの式の幅。 */
function measureNumberRowEm(numbers: readonly number[]): number {
  return measureFormulaGlyphsEm(
    listFormulaGlyphs(
      {
        tokens: numbers.flatMap((value, cardIndex): Make24FormulaToken[] => [
          ...(cardIndex === 0
            ? []
            : [{ kind: "operator", operator: "add" } as const]),
          { kind: "number", cardIndex, value },
        ]),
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
  const numberRowWidth = measureNumberRowEm(numbers);
  const rowWidth = measureFormulaGlyphsEm(glyphs);
  const capacity =
    parenthesisPairSteps
      .map(
        (pairCount) => numberRowWidth + pairCount * PARENTHESIS_PAIR_WIDTH_EM,
      )
      // 同じ幅を違う順に足すと、最後の桁が食い違う。
      .find((candidate) => rowWidth <= candidate + 1e-6) ?? rowWidth;
  return Math.min(MAX_FORMULA_FONT_SIZE, FORMULA_ROW_WIDTH / capacity);
}

/** 字の並びの左右の端から、`x` にいちばん近い入力位置を選ぶ。 */
export function findNearestFormulaCaret(
  tokenRects: readonly { left: number; right: number }[],
  x: number,
): number {
  return tokenRects.filter(({ left, right }) => x > (left + right) / 2).length;
}
