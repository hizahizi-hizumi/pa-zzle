import {
  type PointerEvent as ReactPointerEvent,
  useLayoutEffect,
  useRef,
} from "react";
import type { Make24FormulaOperation } from "@/games/make-24/play/formula-operation";
import type { Make24Formula } from "@/games/make-24/puzzle/formula";
import {
  countMissingMake24FormulaCloses,
  type Make24FormulaEvaluation,
} from "@/games/make-24/puzzle/formula-reading";
import { MAKE_24_TARGET } from "@/games/make-24/puzzle/rules";
import { FormulaCaret } from "@/games/make-24/ui/formula/FormulaCaret";
import { FormulaValue } from "@/games/make-24/ui/formula/FormulaValue";
import {
  FORMULA_TARGET_WIDTH_EM,
  findNearestFormulaCaret,
  getFormulaRowCapacityEm,
  listFormulaGlyphs,
} from "@/games/make-24/ui/formula/formula-layout";
import {
  DIVISION_BY_ZERO_TEXT,
  describeFormula,
  formulaFlawTexts,
} from "@/games/make-24/ui/formula/formula-names";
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
  onMoveCaret: (caret: number) => void;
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

export function FormulaPanel({
  formula,
  pendingDigits,
  evaluation,
  operation,
  cleared,
  onMoveCaret,
}: FormulaPanelProps) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const shownOperationIdRef = useRef(operation?.id ?? null);
  const { tokens, caret } = formula;
  const suppliedCloseCount = countMissingMake24FormulaCloses(tokens);
  const glyphs = listFormulaGlyphs(formula, suppliedCloseCount, pendingDigits);
  const missesTarget =
    !cleared &&
    (evaluation.status === "valued" ||
      evaluation.status === "division-by-zero");
  const flawedIndexes =
    evaluation.status === "malformed" ? evaluation.flaw.tokenIndexes : [];

  // 断られたかは、式の状態を更新した後の描画で初めて分かる。
  useLayoutEffect(() => {
    if (operation && shownOperationIdRef.current !== operation.id) {
      shownOperationIdRef.current = operation.id;
      if (operation.type === "refused") {
        showRefusal(fieldRef.current);
      }
    }
  }, [operation]);

  function moveCaretToPointer(event: ReactPointerEvent<HTMLElement>) {
    const written = fieldRef.current?.querySelectorAll("[data-written-token]");
    onMoveCaret(
      findNearestFormulaCaret(
        Array.from(written ?? [], (element) => element.getBoundingClientRect()),
        event.clientX,
      ),
    );
  }

  return (
    <section
      aria-label="式"
      className={cn(
        "relative flex min-h-0 flex-1 touch-none select-none items-center justify-center rounded-lg font-sans transition-colors duration-(--duration-slow) [container-type:size]",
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
        // 横向きの低い画面では、式の下に空きが無いので、値を右へ添える幅を空ける。
        className="flex w-full max-w-[44rem] items-center font-bold tabular-nums leading-none [@container(max-height:14rem)]:mr-44"
        style={{
          fontSize: `min(6rem, 36cqh, min(100cqw, 44rem) / ${getFormulaRowCapacityEm(glyphs)})`,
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
                data-written-token={tone === "written" ? "" : undefined}
                className={cn(
                  "relative flex shrink-0 justify-center",
                  tone !== "written" && !cleared && "text-foreground/30",
                  tokenIndex !== null &&
                    flawedIndexes.includes(tokenIndex) &&
                    "text-[#d9480f] after:absolute after:inset-x-[0.04em] after:-bottom-[0.18em] after:h-[0.08em] after:rounded-full after:bg-current",
                )}
                style={{
                  width: `${widthEm}em`,
                  marginLeft: `${gapBeforeEm}em`,
                }}
              >
                {tokenIndex === caret && pendingDigits === null && !cleared && (
                  <FormulaCaret side="left" />
                )}
                {text}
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
      <p className="absolute inset-x-0 top-[min(50%+4.5rem,100%-3rem)] flex h-12 items-center justify-center gap-2 text-muted-foreground text-heading [@container(max-height:14rem)]:inset-y-0 [@container(max-height:14rem)]:right-2 [@container(max-height:14rem)]:h-auto [@container(max-height:14rem)]:justify-end">
        {evaluation.status === "malformed" &&
          formulaFlawTexts[evaluation.flaw.reason]}
        {evaluation.status === "division-by-zero" && DIVISION_BY_ZERO_TEXT}
        {evaluation.status === "valued" && missesTarget && (
          <>
            いまの式は
            <span className="text-[1.5rem] text-foreground">
              <FormulaValue value={evaluation.value} />
            </span>
          </>
        )}
      </p>
    </section>
  );
}
