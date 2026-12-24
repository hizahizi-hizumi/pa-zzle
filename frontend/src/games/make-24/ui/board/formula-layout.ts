import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";
import type { Make24Rational } from "@/games/make-24/puzzle/rational";

const DIGIT_WIDTH_EM = 0.637;
const OPERATOR_WIDTH_EM = 0.62;
const PARENTHESIS_WIDTH_EM = 0.38;
/** 入力位置の線が隣の字に触れないための、字と字の間の空き。線を動かしても字がずれないよう、いつも空けておく。 */
const TOKEN_GAP_EM = 0.05;
/** 記号の無い所で並んだ数を、1つの数に見せないための空き。 */
const ADJACENT_NUMBER_GAP_EM = 0.28;

/** 式の行の幅。2けたの数4つ・記号3つ・かっこ2組が、ちょうど入る。 */
export const FORMULA_ROW_WIDTH_EM = 9.1;
/** かっこが3組以上の式だけ字を縮める。1字ごとに大きさを変えないよう、段階で持つ。 */
const formulaRowCapacitiesEm = [FORMULA_ROW_WIDTH_EM, 10, 11.8] as const;

/** 式の字に対する「= 24」の字の大きさ。 */
export const FORMULA_TARGET_SCALE = 1.75;
/** 「= 24」の行のうち、24以外の値に使える幅（「= 24」の字の大きさの em）。 */
const VALUE_MAX_WIDTH_EM = 2.45;
export const FRACTION_DIGIT_SCALE = 0.54;
const FRACTION_PADDING_EM = 0.1;

export type FormulaGlyph = {
  text: string;
  /** `pending` は打ちかけの数字、`supplied` は末尾に補って見せる閉じかっこ。 */
  tone: "written" | "pending" | "supplied";
  tokenIndex: number | null;
  widthEm: number;
  gapBeforeEm: number;
};

function createTokenGlyph(
  token: Make24FormulaToken,
): Pick<FormulaGlyph, "text" | "widthEm"> {
  switch (token.kind) {
    case "number": {
      const text = String(token.value);
      return { text, widthEm: text.length * DIGIT_WIDTH_EM };
    }
    case "operator":
      return {
        text: make24OperatorSymbols[token.operator],
        widthEm: OPERATOR_WIDTH_EM,
      };
    case "open":
      return { text: "(", widthEm: PARENTHESIS_WIDTH_EM };
    case "close":
      return { text: ")", widthEm: PARENTHESIS_WIDTH_EM };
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
            widthEm: pendingDigits.length * DIGIT_WIDTH_EM,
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

export function getFormulaRowCapacityEm(
  glyphs: readonly FormulaGlyph[],
): number {
  const rowWidth = measureFormulaGlyphsEm(glyphs);
  return (
    formulaRowCapacitiesEm.find((capacity) => rowWidth <= capacity) ?? rowWidth
  );
}

/** 24以外の値を「≠ 24」の左の空きに収める、字の大きさの倍率。 */
export function getFormulaValueScale({
  numerator,
  denominator,
}: Make24Rational): number {
  const digitCount = Math.max(
    ...[Math.abs(numerator), denominator].map((part) => String(part).length),
  );
  const magnitudeWidth =
    denominator === 1
      ? digitCount * DIGIT_WIDTH_EM
      : digitCount * DIGIT_WIDTH_EM * FRACTION_DIGIT_SCALE +
        FRACTION_PADDING_EM;
  const width = magnitudeWidth + (numerator < 0 ? OPERATOR_WIDTH_EM : 0);
  return Math.min(1, VALUE_MAX_WIDTH_EM / width);
}

/** 字の並びの左右の端から、`x` にいちばん近い入力位置を選ぶ。 */
export function findNearestFormulaCaret(
  tokenRects: readonly { left: number; right: number }[],
  x: number,
): number {
  return tokenRects.filter(({ left, right }) => x > (left + right) / 2).length;
}
