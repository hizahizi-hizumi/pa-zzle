import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
} from "react";
import { playPartStyles } from "@/components/play-part-styles";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24FormulaInput } from "@/games/make-24/play/formula-writing";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import {
  countMissingMake24FormulaCloses,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import { FormulaAnswerLine } from "@/games/make-24/ui/board/FormulaPanel/FormulaAnswerLine";
import { FormulaCaret } from "@/games/make-24/ui/board/FormulaPanel/FormulaCaret";
import { FormulaCaretCue } from "@/games/make-24/ui/board/FormulaPanel/FormulaCaretCue";
import { FormulaTarget } from "@/games/make-24/ui/board/FormulaPanel/FormulaTarget";
import { FormulaValue } from "@/games/make-24/ui/board/FormulaPanel/FormulaValue";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import {
  FORMULA_PANEL_WIDTH,
  type FormulaGlyph,
  findNearestFormulaCaret,
  formulaPanelGeometry,
  getFormulaCaretOffsetEm,
  getFormulaFontSize,
  getFormulaGlyphRangeEm,
  listFlawedGlyphRanges,
  listFormulaGlyphs,
  toFormulaPanelLength,
} from "@/games/make-24/ui/board/formula-layout";
import { describeFormula } from "@/games/make-24/ui/board/formula-names";
import { showFormulaRefusal } from "@/games/make-24/ui/board/formula-refusal";
import { PROVISIONAL_INK_COLOR } from "@/games/make-24/ui/make-24-tone";
import { cn } from "@/lib/utils";

type FormulaPanelProps = {
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits: string | null;
  evaluation: Make24FormulaEvaluation;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  /** 24ができて、ボタンの消えた空きの真ん中へ寄せるために、式を下へ動かす長さ。 */
  clearedShift: string;
  interactionDisabled: boolean;
  /** 遊び方の例で、指の縦のスクロールを式の上からも始められるようにする。 */
  allowsScroll?: boolean;
  cue?: FormulaCue | null;
  /** 式の字に重ねる、チュートリアルの合図。 */
  highlight?: FormulaHighlight | null;
  onInput: (input: Make24FormulaInput) => void;
};

/** 式の字より小さくして、式を主役にする。 */
const TARGET_FONT_SIZE = 34;
/** 入力位置の線の高さ。式の字の真ん中から上下に等しく伸ばす。 */
const FORMULA_FIELD_HEIGHT_EM = 1.24;

function getGlyphRangeStyle(
  glyphs: readonly FormulaGlyph[],
  { start, end }: Pick<FormulaHighlight, "start" | "end">,
): CSSProperties {
  const { leftEm, widthEm } = getFormulaGlyphRangeEm(glyphs, start, end);
  return { left: `${leftEm}em`, width: `${widthEm}em` };
}

/** 式を直す所として、字に印を付ける所。 */
function listFlawedTokenIndexes(
  evaluation: Make24FormulaEvaluation,
): readonly number[] {
  switch (evaluation.status) {
    case "malformed":
      return evaluation.flaw.tokenIndexes;
    case "division-by-zero":
      return evaluation.divisorTokenIndexes;
    case "awaiting-close":
      return evaluation.openTokenIndexes;
    case "incomplete":
    case "valued":
      return [];
  }
}

export function FormulaPanel({
  numbers,
  formula,
  pendingDigits,
  evaluation,
  operation,
  cleared,
  clearedShift,
  interactionDisabled,
  allowsScroll = false,
  cue = null,
  highlight = null,
  onInput,
}: FormulaPanelProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const shownOperationIdRef = useRef(operation?.id ?? null);
  /** なぞっている間、最後に知らせた入力位置。 */
  const draggedCaretRef = useRef<number | null>(null);
  const { tokens, caret } = formula;
  const suppliedCloseCount = countMissingMake24FormulaCloses(formula);
  const glyphs = listFormulaGlyphs(formula, suppliedCloseCount, pendingDigits);
  const missesTarget =
    !cleared &&
    (evaluation.status === "valued" ||
      evaluation.status === "division-by-zero");
  const flawedIndexes = listFlawedTokenIndexes(evaluation);
  // 閉じる前の「(」は書いている途中で、決まりに反していない。
  const breaksRule = evaluation.status !== "awaiting-close";

  // 断られたか、どの字が入ったかは、式の状態を更新した後の描画で初めて分かる。
  useLayoutEffect(() => {
    if (operation && shownOperationIdRef.current !== operation.id) {
      shownOperationIdRef.current = operation.id;
      if (operation.type === "refused") {
        showFormulaRefusal(fieldRef.current);
      }
    }
  }, [operation]);

  const caretCue = cue?.edit.type === "move-caret" ? cue.edit.caret : null;

  /** 触れた時はスクロールの始まりと見分けられないので、離すまで入力位置を動かさない。スクロールが始まると、離した知らせは来ない。 */
  function mayStartScroll({ pointerType }: ReactPointerEvent): boolean {
    return allowsScroll && pointerType === "touch";
  }

  function moveCaretToPointer(event: ReactPointerEvent<HTMLElement>) {
    if (interactionDisabled) {
      return;
    }
    const written = fieldRef.current?.querySelectorAll("[data-written-token]");
    const pointedCaret = findNearestFormulaCaret(
      Array.from(written ?? [], (element) => element.getBoundingClientRect()),
      event.clientX,
    );
    if (draggedCaretRef.current !== pointedCaret) {
      draggedCaretRef.current = pointedCaret;
      onInput({ type: "move-caret", caret: pointedCaret });
    }
  }

  return (
    <section
      aria-label="式"
      data-cleared-shift
      className={cn(
        "relative w-full select-none [container-type:inline-size]",
        // 式の先頭を指す印と指が式の面の左右へ出るので、その外側まで押せるようにする。
        "before:absolute before:-inset-x-4 before:inset-y-0",
        // 遊び方の指が、下のボタンに隠れないように、ボタンより前に出す。
        "z-10",
        allowsScroll ? "touch-pan-y" : "touch-none",
      )}
      style={{
        translate: cleared ? `0 calc(${clearedShift})` : undefined,
        aspectRatio: `${FORMULA_PANEL_WIDTH} / ${formulaPanelGeometry.height}`,
      }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || mayStartScroll(event)) {
          return;
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);
        draggedCaretRef.current = null;
        moveCaretToPointer(event);
      }}
      onPointerMove={(event) => {
        if (
          event.currentTarget.hasPointerCapture?.(event.pointerId) &&
          !mayStartScroll(event)
        ) {
          moveCaretToPointer(event);
        }
      }}
      onPointerUp={(event) => {
        if (event.isPrimary && mayStartScroll(event)) {
          draggedCaretRef.current = null;
          moveCaretToPointer(event);
        }
      }}
    >
      <FormulaAnswerLine />
      <div
        data-formula-row
        role="img"
        aria-label={`${describeFormula({ formula, suppliedCloseCount, pendingDigits })}。${missesTarget ? "24ではない" : `目標は${MAKE_24_TARGET}`}`}
        className={cn(
          "absolute inset-x-0 flex h-0 items-center justify-center leading-none",
          playPartStyles.own,
        )}
        style={{
          top: toFormulaPanelLength(formulaPanelGeometry.formulaCenter),
          fontSize: toFormulaPanelLength(getFormulaFontSize(numbers, glyphs)),
        }}
      >
        <div
          ref={fieldRef}
          className="relative flex shrink-0 items-center"
          style={{ height: `${FORMULA_FIELD_HEIGHT_EM}em` }}
        >
          {glyphs.map(
            ({ text, tone, tokenIndex, widthEm, gapBeforeEm }, index) => {
              const flawed =
                tokenIndex !== null && flawedIndexes.includes(tokenIndex);
              return (
                <span
                  // 同じ字が何度も並ぶので、並びの中の場所でしか区別できない。
                  // biome-ignore lint/suspicious/noArrayIndexKey: 並びの中の場所が字の同一性になる。
                  key={index}
                  data-flawed={flawed ? "" : undefined}
                  data-supplied-close={tone === "supplied" ? "" : undefined}
                  data-written-token={tone === "written" ? "" : undefined}
                  className={cn(
                    "relative flex h-full shrink-0 items-center justify-center",
                    breaksRule && flawed && "text-play-wrong",
                  )}
                  style={{
                    width: `${widthEm}em`,
                    marginLeft: `${gapBeforeEm}em`,
                    color:
                      tone === "written" || cleared
                        ? undefined
                        : PROVISIONAL_INK_COLOR,
                  }}
                >
                  {tokenIndex === caret && pendingDigits === null && (
                    <FormulaCaret
                      side="left"
                      offsetEm={getFormulaCaretOffsetEm(gapBeforeEm)}
                    />
                  )}
                  {tokenIndex === caretCue && (
                    <FormulaCaretCue
                      side="left"
                      offsetEm={getFormulaCaretOffsetEm(gapBeforeEm)}
                    >
                      {cue?.content}
                    </FormulaCaretCue>
                  )}
                  {text}
                  {index === tokens.length - 1 &&
                    index === glyphs.length - 1 &&
                    caretCue === tokens.length && (
                      <FormulaCaretCue
                        side="right"
                        offsetEm={getFormulaCaretOffsetEm(0)}
                      >
                        {cue?.content}
                      </FormulaCaretCue>
                    )}
                  {(tone === "pending" ||
                    (index === glyphs.length - 1 &&
                      caret === tokens.length &&
                      tone === "written")) && (
                    <FormulaCaret
                      side="right"
                      offsetEm={getFormulaCaretOffsetEm(0)}
                    />
                  )}
                </span>
              );
            },
          )}
          {glyphs.length === 0 && (
            <span className="relative h-full">
              <FormulaCaret side="left" offsetEm={getFormulaCaretOffsetEm(0)} />
            </span>
          )}
          {listFlawedGlyphRanges(glyphs, flawedIndexes).map((range) => (
            <span
              key={range.start}
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-[calc(50%+0.52em)] h-[0.07em]",
                breaksRule ? "bg-play-wrong" : "bg-play-given",
              )}
              style={getGlyphRangeStyle(glyphs, range)}
            />
          ))}
          {highlight && (
            <span
              className="pointer-events-none absolute top-1/2 h-[1.24em] -translate-y-1/2 rounded-md"
              style={getGlyphRangeStyle(glyphs, highlight)}
            >
              {highlight.content}
            </span>
          )}
        </div>
      </div>
      <div
        className="absolute inset-x-0"
        style={{
          top: toFormulaPanelLength(formulaPanelGeometry.targetCenter),
          fontSize: toFormulaPanelLength(TARGET_FONT_SIZE),
        }}
      >
        <FormulaTarget
          status={cleared ? "reached" : missesTarget ? "missed" : "aimed"}
          value={
            evaluation.status === "valued" &&
            missesTarget && <FormulaValue value={evaluation.value} />
          }
        />
      </div>
    </section>
  );
}
