import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
} from "react";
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
import { FormulaTarget } from "@/games/make-24/ui/board/FormulaPanel/FormulaTarget";
import { FormulaValue } from "@/games/make-24/ui/board/FormulaPanel/FormulaValue";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import {
  FORMULA_ROW_WIDTH_EM,
  FORMULA_TARGET_SCALE,
  type FormulaGlyph,
  findNearestFormulaCaret,
  getFormulaCaretOffsetEm,
  getFormulaGlyphRangeEm,
  getFormulaRowCapacityEm,
  listFlawedGlyphRanges,
  listFormulaGlyphs,
} from "@/games/make-24/ui/board/formula-layout";
import { describeFormula } from "@/games/make-24/ui/board/formula-names";
import { showFormulaRefusal } from "@/games/make-24/ui/board/formula-refusal";
import { make24ToneClassNames } from "@/games/make-24/ui/make-24-tone";
import { MOTION_EASING, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type FormulaPanelProps = {
  formula: Make24Formula;
  pendingDigits: string | null;
  evaluation: Make24FormulaEvaluation;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  interactionDisabled: boolean;
  /** `figure` は、チュートリアルと遊び方の例で、幅だけから大きさを決める。 */
  layout?: "play" | "figure";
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
const REACHED_TARGET_OFFSET = `min(0px, 26.5vmin - ${FORMULA_ROW_WIDTH_EM / 2 / FORMULA_TARGET_SCALE}em)`;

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

  const inPlay = layout === "play";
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
        "relative flex select-none flex-col items-center justify-center",
        make24ToneClassNames.ink,
        // 式の先頭を指す印と指が欄の左右へ出るので、その外側まで押せるようにする。
        "before:absolute before:-inset-x-4 before:inset-y-0",
        inPlay
          ? "min-h-0 flex-1 [container-type:size]"
          : "z-10 w-full [container-type:inline-size]",
        allowsScroll ? "touch-pan-y" : "touch-none",
      )}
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
      <div
        className={cn(
          "flex shrink-0 flex-col font-bold tabular-nums leading-none",
          inPlay
            ? // 切り抜きのくぼみは画面の真ん中の高さに入るので、式をその上に置く。
              "mb-[min(8vmin,10cqh)]"
            : "transition-transform duration-(--duration-slow) motion-reduce:transition-none",
          // ボタンの消えた空きを上下に分け、できた式を面の真ん中に置く。
          !inPlay &&
            cleared &&
            "translate-y-18 delay-(--duration-fast) motion-reduce:delay-0",
        )}
        style={{
          width: `${FORMULA_ROW_WIDTH_EM}em`,
          fontSize: inPlay
            ? `min(${100 / FORMULA_ROW_WIDTH_EM}cqw, 24cqh)`
            : `${100 / FORMULA_ROW_WIDTH_EM}cqw`,
        }}
      >
        <div
          data-formula-row
          role="img"
          aria-label={`${describeFormula({ formula, suppliedCloseCount, pendingDigits })}。${missesTarget ? "24ではない" : `目標は${MAKE_24_TARGET}`}`}
          className="flex h-[1.4em] items-center"
        >
          <div
            ref={fieldRef}
            className="relative flex h-[1.4em] items-center"
            style={{
              fontSize: `${FORMULA_ROW_WIDTH_EM / getFormulaRowCapacityEm(glyphs)}em`,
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
                    "relative flex shrink-0 justify-center",
                    tone !== "written" &&
                      !cleared &&
                      make24ToneClassNames.pendingInk,
                  )}
                  style={{
                    width: `${widthEm}em`,
                    marginLeft: `${gapBeforeEm}em`,
                  }}
                >
                  {tokenIndex === caret &&
                    pendingDigits === null &&
                    !cleared && (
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
              <span className="relative h-[1em]">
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
                className="pointer-events-none absolute top-[calc(50%+0.65em)] h-[0.09em] rounded-full bg-[#2f6fed]"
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
        <div style={{ fontSize: `${FORMULA_TARGET_SCALE}em` }}>
          <FormulaTarget
            status={cleared ? "reached" : missesTarget ? "missed" : "aimed"}
            value={
              evaluation.status === "valued" &&
              missesTarget && <FormulaValue value={evaluation.value} />
            }
            reachedOffset={inPlay ? REACHED_TARGET_OFFSET : "0px"}
          />
        </div>
      </div>
    </section>
  );
}
