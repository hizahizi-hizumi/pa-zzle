import type {
  Make24Formula,
  Make24FormulaToken,
} from "@/games/make-24/puzzle/formula";
import { make24OperatorSymbols } from "@/games/make-24/puzzle/operator";

const DIGIT_WIDTH_EM = 0.64;
const OPERATOR_WIDTH_EM = 0.7;
const PARENTHESIS_WIDTH_EM = 0.34;
/** 記号の無い所で並んだ数を、1つの数に見せないための空き。 */
const ADJACENT_NUMBER_GAP_EM = 0.28;

/** 「= 24」の幅。 */
export const FORMULA_TARGET_WIDTH_EM = 2.1;
/** 欄の左端と式の間に置く 4px が、いちばん小さい字でも入る幅。 */
const FIELD_PADDING_EM = 0.16;

/** 式の欄の左端から「= 24」の右端までに入る幅。1字ごとに字の大きさを変えないよう、大きい字から順に段階で持つ。 */
const formulaRowCapacitiesEm = [5.6, 8, 10.9, 13.4] as const;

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
  const written = tokens.map((token, tokenIndex): FormulaGlyph => {
    const followsNumber =
      token.kind === "number" && tokens[tokenIndex - 1]?.kind === "number";
    return {
      ...createTokenGlyph(token),
      tone: "written",
      tokenIndex,
      gapBeforeEm: followsNumber ? ADJACENT_NUMBER_GAP_EM : 0,
    };
  });
  const supplied = Array.from(
    { length: suppliedCloseCount },
    (_, index): FormulaGlyph => ({
      ...createTokenGlyph({ kind: "close" }),
      tone: "supplied",
      tokenIndex: tokens.length + index,
      gapBeforeEm: 0,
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
            gapBeforeEm: 0,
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

export function getFormulaRowCapacityEm(
  glyphs: readonly FormulaGlyph[],
): number {
  const rowWidth =
    FIELD_PADDING_EM + measureFormulaGlyphsEm(glyphs) + FORMULA_TARGET_WIDTH_EM;
  return (
    formulaRowCapacitiesEm.find((capacity) => rowWidth <= capacity) ?? rowWidth
  );
}

/** 字の並びの左右の端から、`x` にいちばん近い入力位置を選ぶ。 */
export function findNearestFormulaCaret(
  tokenRects: readonly { left: number; right: number }[],
  x: number,
): number {
  return tokenRects.filter(({ left, right }) => x > (left + right) / 2).length;
}
