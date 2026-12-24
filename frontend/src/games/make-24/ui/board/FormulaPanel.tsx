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
import { FormulaValue } from "@/games/make-24/ui/board/FormulaPanel/FormulaValue";
import type {
  FormulaCue,
  FormulaHighlight,
} from "@/games/make-24/ui/board/formula-cue";
import {
  FORMULA_TARGET_WIDTH_EM,
  type FormulaGlyph,
  findNearestFormulaCaret,
  getFormulaRowCapacityEm,
  listFormulaGlyphs,
  measureFormulaGlyphsEm,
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
  interactionDisabled: boolean;
  /** `figure` は、チュートリアルと遊び方の例で、値までを決まった高さに収める。 */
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

/** 欄の左の縁と式の間（`pl-1`）。 */
const FIELD_PADDING_PX = 4;

function getHighlightStyle(
  glyphs: readonly FormulaGlyph[],
  { start, end }: FormulaHighlight,
): CSSProperties {
  return {
    left: `calc(${FIELD_PADDING_PX}px + ${measureFormulaGlyphsEm(glyphs.slice(0, start))}em)`,
    width: `${measureFormulaGlyphsEm(glyphs.slice(start, end))}em`,
  };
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
        "relative flex select-none items-center justify-center rounded-lg font-sans transition-colors duration-(--duration-slow)",
        // 式の先頭を指す印と指が欄の左右へ出るので、その外側まで押せるようにする。
        "before:absolute before:-inset-x-3 before:inset-y-0",
        inPlay
          ? "min-h-0 flex-1 [container-type:size]"
          : "w-full flex-col [container-type:inline-size]",
        allowsScroll ? "touch-pan-y" : "touch-none",
        cleared
          ? "bg-[#fdf0c8] text-[#241d0c] shadow-[0_0_0_6px_#fdf0c8]"
          : "text-foreground",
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
          "relative flex w-full flex-col",
          // 横向きの低い画面では、式の下に空きが無いので、値を右へ添える幅を空ける。
          inPlay && "max-w-[44rem] [@container(max-height:14rem)]:mr-44",
        )}
      >
        <div
          data-formula-row
          role="img"
          aria-label={`${describeFormula({ formula, suppliedCloseCount, pendingDigits })}。${missesTarget ? "24ではない" : `目標は${MAKE_24_TARGET}`}`}
          className={cn(
            "flex w-full items-center font-bold tabular-nums leading-none",
            !inPlay &&
              "h-[4.75rem] transition-transform duration-(--duration-slow) motion-reduce:transition-none",
            // 値の消えた空きを上下に分け、できた式を面の真ん中に置く。
            !inPlay && cleared && "translate-y-[1.375rem]",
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
              "relative flex h-[1.6em] min-w-0 flex-1 items-center rounded-lg pl-1",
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
                  {tokenIndex === caret &&
                    pendingDigits === null &&
                    !cleared && (
                      <FormulaCaret side="left" blinks={caretBlinks} />
                    )}
                  {tokenIndex === caretCue && (
                    <FormulaCaretCue side="left">
                      {cue?.content}
                    </FormulaCaretCue>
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
                    !cleared && (
                      <FormulaCaret side="right" blinks={caretBlinks} />
                    )}
                </span>
              ),
            )}
            {glyphs.length === 0 && (
              <span className="relative h-[1em]">
                <FormulaCaret side="left" blinks={caretBlinks} />
              </span>
            )}
            {highlight && (
              <span
                className="pointer-events-none absolute top-1/2 h-[1.24em] -translate-y-1/2 rounded-md"
                style={getHighlightStyle(glyphs, highlight)}
              >
                {highlight.content}
              </span>
            )}
          </div>
          <div
            className={cn(
              "flex justify-end gap-[0.1em]",
              // まだ目標のままの「= 24」を、24になった印と見分けられるようにする。
              !missesTarget && !cleared && "text-foreground/45",
            )}
            style={{ width: `${FORMULA_TARGET_WIDTH_EM}em` }}
          >
            <span>{missesTarget ? "≠" : "="}</span>
            <span>{MAKE_24_TARGET}</span>
          </div>
        </div>
        <p
          className={cn(
            "flex items-center gap-2 font-semibold text-[1.5rem] text-muted-foreground",
            // 式の中を指す指が答えを隠さないよう、「≠ 24」の下に置く。プレイ画面では、式の位置を動かさないよう重ねて置く。
            inPlay
              ? "absolute top-full right-0 h-12 [@container(max-height:14rem)]:inset-y-0 [@container(max-height:14rem)]:right-auto [@container(max-height:14rem)]:left-full [@container(max-height:14rem)]:h-auto [@container(max-height:14rem)]:w-44 [@container(max-height:14rem)]:justify-end [@container(max-height:14rem)]:pr-2"
              : "h-11 self-end",
          )}
        >
          {evaluation.status === "valued" && missesTarget && (
            <>
              <span aria-hidden="true">=</span>
              <FormulaValue value={evaluation.value} />
            </>
          )}
        </p>
      </div>
    </section>
  );
}
