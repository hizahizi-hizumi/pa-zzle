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
import { FormulaCaret } from "@/games/make-24/ui/board/FormulaPanel/FormulaCaret";
import { FormulaCaretCue } from "@/games/make-24/ui/board/FormulaPanel/FormulaCaretCue";
import { FormulaPaper } from "@/games/make-24/ui/board/FormulaPanel/FormulaPaper";
import { FormulaTarget } from "@/games/make-24/ui/board/FormulaPanel/FormulaTarget";
import { FormulaValue } from "@/games/make-24/ui/board/FormulaPanel/FormulaValue";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import {
  FORMULA_PAPER_CELL,
  FORMULA_PAPER_WIDTH,
  FORMULA_ROW_WIDTH,
  type FormulaGlyph,
  type FormulaPaperLayout,
  findNearestFormulaCaret,
  formulaPaperRows,
  getFormulaCaretOffsetEm,
  getFormulaFontSize,
  getFormulaGlyphRangeEm,
  getFormulaPaperHeight,
  listFlawedGlyphRanges,
  listFormulaGlyphs,
  toFormulaPaperLength,
} from "@/games/make-24/ui/board/formula-layout";
import { describeFormula } from "@/games/make-24/ui/board/formula-names";
import { showFormulaRefusal } from "@/games/make-24/ui/board/formula-refusal";
import { make24ToneClassNames } from "@/games/make-24/ui/make-24-tone";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type FormulaPanelProps = {
  numbers: readonly number[];
  formula: Make24Formula;
  pendingDigits: string | null;
  evaluation: Make24FormulaEvaluation;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  interactionDisabled: boolean;
  /** `figure` は、チュートリアルと遊び方の例の、行の少ない用紙。 */
  layout?: FormulaPaperLayout;
  /** 遊び方の例で、指の縦のスクロールを式の上からも始められるようにする。 */
  allowsScroll?: boolean;
  /** 縦の線を点滅させるか。遊び方の例は、触る前は静止させる。 */
  caretBlinks?: boolean;
  cue?: FormulaCue | null;
  /** 式の字に重ねる、チュートリアルの合図。 */
  highlight?: FormulaHighlight | null;
  onInput: (input: Make24FormulaInput) => void;
};

const WRITTEN_GLYPH_APPEAR_MS = 120;

/**
 * 結果へ移るとき、画面はピースの形に切り抜かれ、辺のくぼみが画面の短い辺の 0.225 倍まで入る。
 * 「= 24」の右端をくぼみの手前に置き、「24」が欠けないようにする。
 */
const REACHED_TARGET_OFFSET = `min(0px, 26.5vmin - ${toFormulaPaperLength(FORMULA_ROW_WIDTH / 2)})`;

const TARGET_FONT_SIZE = 44;
/** 数字の高さの真ん中から、字を乗せる線までの長さ。 */
const DIGIT_CENTER_TO_BASELINE_EM = 0.36;
/** 入力位置の線の高さ。式の字の真ん中から上下に等しく伸ばす。 */
const FORMULA_FIELD_HEIGHT_EM = 1.24;

/** 書いたばかりの字を短く現す。 */
function showWrittenGlyph(element: Element | null | undefined): void {
  element?.animate?.(
    prefersReducedMotion()
      ? [{ opacity: 0.2 }, { opacity: 1 }]
      : [
          { opacity: 0.2, transform: "scale(0.7)" },
          { opacity: 1, transform: "scale(1)" },
        ],
    { duration: WRITTEN_GLYPH_APPEAR_MS, easing: MOTION_EASING.enter },
  );
}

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
  interactionDisabled,
  layout = "play",
  allowsScroll = false,
  caretBlinks = true,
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

  // 断られたか、どの字が入ったかは、式の状態を更新した後の描画で初めて分かる。
  useLayoutEffect(() => {
    if (operation && shownOperationIdRef.current !== operation.id) {
      shownOperationIdRef.current = operation.id;
      if (operation.type === "refused") {
        showFormulaRefusal(fieldRef.current, "formula");
      } else if (
        operation.type === "inserted" ||
        operation.type === "replaced"
      ) {
        showWrittenGlyph(
          fieldRef.current?.querySelectorAll("[data-written-text]")[caret - 1],
        );
      }
    }
  }, [operation, caret]);

  const paperRows = formulaPaperRows[layout];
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
      className={cn(
        "relative w-full select-none [container-type:inline-size]",
        // 式の先頭を指す印と指が用紙の左右へ出るので、その外側まで押せるようにする。
        "before:absolute before:-inset-x-4 before:inset-y-0",
        // 遊び方の指が、下のボタンに隠れないようにする。
        layout === "figure" &&
          "z-10 transition-transform duration-(--duration-slow) motion-reduce:transition-none",
        // ボタンの消えた空きを上下に分け、できた式を面の真ん中に置く。
        layout === "figure" &&
          cleared &&
          "translate-y-[calc(var(--formula-keypad-height)/2)] delay-(--duration-fast) motion-reduce:delay-0",
        allowsScroll ? "touch-pan-y" : "touch-none",
      )}
      style={{
        aspectRatio: `${FORMULA_PAPER_WIDTH} / ${getFormulaPaperHeight(layout)}`,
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
      <FormulaPaper layout={layout} />
      <div
        data-formula-row
        role="img"
        aria-label={`${describeFormula({ formula, suppliedCloseCount, pendingDigits })}。${missesTarget ? "24ではない" : `目標は${MAKE_24_TARGET}`}`}
        className={cn("absolute leading-none", playPartStyles.own)}
        style={{
          left: toFormulaPaperLength(FORMULA_PAPER_CELL),
          top: toFormulaPaperLength(
            FORMULA_PAPER_CELL * paperRows.formulaBaseline,
          ),
          fontSize: toFormulaPaperLength(getFormulaFontSize(numbers, glyphs)),
        }}
      >
        <div
          ref={fieldRef}
          className="relative flex items-center"
          style={{
            height: `${FORMULA_FIELD_HEIGHT_EM}em`,
            marginTop: `${-(DIGIT_CENTER_TO_BASELINE_EM + FORMULA_FIELD_HEIGHT_EM / 2)}em`,
          }}
        >
          {glyphs.map(
            ({ text, tone, tokenIndex, widthEm, gapBeforeEm }, index) => (
              <span
                // 同じ字が何度も並ぶので、並びの中の場所でしか区別できない。
                // biome-ignore lint/suspicious/noArrayIndexKey: 並びの中の場所が字の同一性になる。
                key={index}
                data-flawed={
                  tokenIndex !== null && flawedIndexes.includes(tokenIndex)
                    ? ""
                    : undefined
                }
                data-written-token={tone === "written" ? "" : undefined}
                className={cn(
                  "relative flex h-full shrink-0 items-center justify-center",
                  tone !== "written" &&
                    !cleared &&
                    make24ToneClassNames.pendingInk,
                )}
                style={{
                  width: `${widthEm}em`,
                  marginLeft: `${gapBeforeEm}em`,
                }}
              >
                {tokenIndex === caret && pendingDigits === null && !cleared && (
                  <FormulaCaret
                    side="left"
                    offsetEm={getFormulaCaretOffsetEm(gapBeforeEm)}
                    blinks={caretBlinks}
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
                <span
                  data-written-text={tone === "written" ? "" : undefined}
                  className="inline-block"
                >
                  {text}
                </span>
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
                    tone === "written")) &&
                  !cleared && (
                    <FormulaCaret
                      side="right"
                      offsetEm={getFormulaCaretOffsetEm(0)}
                      blinks={caretBlinks}
                    />
                  )}
              </span>
            ),
          )}
          {glyphs.length === 0 && (
            <span className="relative h-full">
              <FormulaCaret
                side="left"
                offsetEm={getFormulaCaretOffsetEm(0)}
                blinks={caretBlinks}
              />
            </span>
          )}
          {listFlawedGlyphRanges(glyphs, flawedIndexes).map((range) => (
            <span
              key={range.start}
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute top-[calc(50%+0.65em)] h-[0.09em]",
                // 閉じる前の「(」は書いている途中で、決まりに反していない。
                evaluation.status === "awaiting-close"
                  ? "bg-play-given"
                  : "bg-play-wrong",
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
        className="absolute"
        style={{
          right: toFormulaPaperLength(FORMULA_PAPER_CELL),
          top: toFormulaPaperLength(
            FORMULA_PAPER_CELL *
              (paperRows.formula + paperRows.answerBaseline) -
              TARGET_FONT_SIZE * DIGIT_CENTER_TO_BASELINE_EM,
          ),
          fontSize: toFormulaPaperLength(TARGET_FONT_SIZE),
        }}
      >
        <FormulaTarget
          status={cleared ? "reached" : missesTarget ? "missed" : "aimed"}
          value={
            evaluation.status === "valued" &&
            missesTarget && (
              <FormulaValue value={evaluation.value} layout={layout} />
            )
          }
          reachedOffset={layout === "play" ? REACHED_TARGET_OFFSET : "0px"}
        />
      </div>
    </section>
  );
}
