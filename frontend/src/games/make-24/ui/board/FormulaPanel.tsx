import {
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
import { FormulaCaret } from "@/games/make-24/ui/board/FormulaCaret";
import { FormulaCaretCue } from "@/games/make-24/ui/board/FormulaCaretCue";
import { FormulaValue } from "@/games/make-24/ui/board/FormulaValue";
import type { FormulaCue } from "@/games/make-24/ui/board/formula-cue";
import {
  FORMULA_TARGET_WIDTH_EM,
  findNearestFormulaCaret,
  getFormulaRowCapacityEm,
  listFormulaGlyphs,
} from "@/games/make-24/ui/board/formula-layout";
import { describeFormula } from "@/games/make-24/ui/board/formula-names";
import {
  MOTION_EASING,
  playRejectionShake,
  prefersReducedMotion,
} from "@/lib/motion";
import { cn } from "@/lib/utils";

type FormulaPanelProps = {
  formula: Make24Formula;
  pendingDigits: string | null;
  evaluation: Make24FormulaEvaluation;
  operation: Make24FormulaOperation | null;
  cleared: boolean;
  /** `figure` は、チュートリアルと遊び方の例で、値までを決まった高さに収める。 */
  layout?: "play" | "figure";
  /** 遊び方の例で、指の縦のスクロールを式の上からも始められるようにする。 */
  allowsScroll?: boolean;
  cue?: FormulaCue | null;
  onInput: (input: Make24FormulaInput) => void;
};

const REFUSAL_SHAKE_MS = 260;
const REFUSAL_BLINK_MS = 400;

function showRefusal(element: HTMLElement | null): void {
  if (prefersReducedMotion()) {
    element?.animate?.(
      [{ opacity: 0.3 }, { opacity: 0.3, offset: 0.6 }, { opacity: 1 }],
      { duration: REFUSAL_BLINK_MS },
    );
    return;
  }
  playRejectionShake(
    element,
    [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { durationMs: REFUSAL_SHAKE_MS, easing: MOTION_EASING.standard },
  );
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
  layout = "play",
  allowsScroll = false,
  cue = null,
  onInput,
}: FormulaPanelProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const { tokens, caret } = formula;
  const suppliedCloseCount = countMissingMake24FormulaCloses(formula);
  const glyphs = listFormulaGlyphs(formula, suppliedCloseCount, pendingDigits);
  const missesTarget =
    !cleared &&
    (evaluation.status === "valued" ||
      evaluation.status === "division-by-zero");
  const flawedIndexes = listFlawedTokenIndexes(evaluation);

  // 断られたかは、式の状態を更新した後の描画で初めて分かる。
  useLayoutEffect(() => {
    if (operation && shownOperationIdRef.current !== operation.id) {
      shownOperationIdRef.current = operation.id;
      if (operation.type === "refused") {
        showRefusal(fieldRef.current);
      }
    }
  }, [operation]);

  const inPlay = layout === "play";
  const caretCue = cue?.edit.type === "move-caret" ? cue.edit.caret : null;
  const rowCapacityEm = getFormulaRowCapacityEm(glyphs);

  function moveCaretToPointer(event: ReactPointerEvent<HTMLElement>) {
    const written = fieldRef.current?.querySelectorAll("[data-written-token]");
    onInput({
      type: "move-caret",
      caret: findNearestFormulaCaret(
        Array.from(written ?? [], (element) => element.getBoundingClientRect()),
        event.clientX,
      ),
    });
  }

  return (
    <section
      aria-label="式"
      className={cn(
        "relative flex select-none items-center justify-center rounded-lg font-sans transition-colors duration-(--duration-slow)",
        inPlay
          ? "min-h-0 flex-1 [container-type:size]"
          : "w-full flex-col [container-type:inline-size]",
        allowsScroll ? "touch-pan-y" : "touch-none",
        cleared
          ? "bg-[#fdf0c8] text-[#241d0c] shadow-[0_0_0_6px_#fdf0c8]"
          : "text-foreground",
      )}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) {
          return;
        }
        event.currentTarget.setPointerCapture?.(event.pointerId);
        moveCaretToPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          moveCaretToPointer(event);
        }
      }}
    >
      <div
        data-formula-row
        role="img"
        aria-label={`${describeFormula({ formula, suppliedCloseCount, pendingDigits })}。${missesTarget ? "24ではない" : `目標は${MAKE_24_TARGET}`}`}
        className={cn(
          "flex w-full items-center font-bold tabular-nums leading-none",
          // 横向きの低い画面では、式の下に空きが無いので、値を右へ添える幅を空ける。
          inPlay
            ? "max-w-[44rem] [@container(max-height:14rem)]:mr-44"
            : "h-[4.75rem]",
        )}
        style={{
          fontSize: inPlay
            ? `min(6rem, 36cqh, min(100cqw, 44rem) / ${rowCapacityEm})`
            : `min(2.875rem, 100cqw / ${rowCapacityEm})`,
        }}
      >
        <div
          ref={fieldRef}
          className={cn(
            "flex h-[1.6em] min-w-0 flex-1 items-center rounded-lg pl-1",
            !cleared && "bg-muted",
          )}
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
                  tone !== "written" && !cleared && "text-foreground/30",
                  "data-[flawed]:text-[#d9480f] data-[flawed]:after:absolute data-[flawed]:after:inset-x-[0.04em] data-[flawed]:after:-bottom-[0.18em] data-[flawed]:after:h-[0.08em] data-[flawed]:after:rounded-full data-[flawed]:after:bg-current",
                )}
                style={{
                  width: `${widthEm}em`,
                  marginLeft: `${gapBeforeEm}em`,
                }}
              >
                {tokenIndex === caret && pendingDigits === null && !cleared && (
                  <FormulaCaret side="left" />
                )}
                {tokenIndex === caretCue && (
                  <FormulaCaretCue side="left">{cue?.content}</FormulaCaretCue>
                )}
                {text}
                {index === tokens.length - 1 &&
                  index === glyphs.length - 1 &&
                  caretCue === tokens.length && (
                    <FormulaCaretCue side="right">
                      {cue?.content}
                    </FormulaCaretCue>
                  )}
                {(tone === "pending" ||
                  (index === glyphs.length - 1 &&
                    caret === tokens.length &&
                    tone === "written")) &&
                  !cleared && <FormulaCaret side="right" />}
              </span>
            ),
          )}
          {glyphs.length === 0 && (
            <span className="relative h-[1em]">
              <FormulaCaret side="left" />
            </span>
          )}
        </div>
        <div
          className="flex justify-end gap-[0.1em]"
          style={{ width: `${FORMULA_TARGET_WIDTH_EM}em` }}
        >
          <span>{missesTarget ? "≠" : "="}</span>
          <span>{MAKE_24_TARGET}</span>
        </div>
      </div>
      <p
        className={cn(
          "flex items-center justify-center gap-2 font-semibold text-[1.5rem] text-muted-foreground",
          inPlay
            ? "absolute inset-x-0 top-[min(50%+4.5rem,100%-3rem)] h-12 [@container(max-height:14rem)]:inset-y-0 [@container(max-height:14rem)]:right-2 [@container(max-height:14rem)]:h-auto [@container(max-height:14rem)]:justify-end"
            : "h-11",
        )}
      >
        {evaluation.status === "valued" && missesTarget && (
          <>
            <span aria-hidden="true">=</span>
            <FormulaValue value={evaluation.value} />
          </>
        )}
      </p>
    </section>
  );
}
