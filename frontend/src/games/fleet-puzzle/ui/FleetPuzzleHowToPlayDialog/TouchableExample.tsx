import type { ReactNode } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import type {
  FleetPuzzleLine,
  FleetPuzzleMark,
} from "@/games/fleet-puzzle/puzzle/board";
import { createFleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getFleetPuzzleClueState } from "@/games/fleet-puzzle/puzzle/rules";
import {
  type FleetPuzzleExampleHint,
  type FleetPuzzleExampleRule,
  type FleetPuzzleExampleViolation,
  findFleetPuzzleExampleHint,
  findFleetPuzzleExampleOtherViolation,
  hasFleetPuzzleExampleFoundShip,
  judgeFleetPuzzleExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/example-board";
import type {
  FleetPuzzleFigureState,
  FleetPuzzleHowToPlayExample,
} from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/figure-boards";
import { HowToPlayFigure } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/HowToPlayFigure";
import { TraceHint } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/TouchableExample/TraceHint";
import { useTouchableExample } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog/use-touchable-example";

export type FleetPuzzleExampleCaption =
  | { kind: "rule"; rule: FleetPuzzleExampleRule }
  /** 例の盤面の見どころ。`emptiedText` は、置いた物が全部空白に戻ったときに替える言葉。 */
  | { kind: "fact"; text: string; emptiedText?: string }
  | { kind: "forming" }
  | { kind: "line"; line: FleetPuzzleLine };

type TouchableExampleProps = {
  example: FleetPuzzleHowToPlayExample;
  caption: FleetPuzzleExampleCaption;
};

const ruleLabels = {
  clue: { allowed: "数字どおり", disallowed: "数字より多い" },
  fleet: { allowed: "一覧どおり", disallowed: "一覧に無い" },
  straight: { allowed: "まっすぐ", disallowed: "曲がっている" },
  apart: { allowed: "離れている", disallowed: "くっついている" },
} as const satisfies Record<FleetPuzzleExampleRule, HowToPlayVerdictLabels>;

/** いちばん狭い画面でも、例の盤面の幅に収まる短い言葉にする。 */
const violationReasons = {
  "over-clue": "数字より多い船",
  overlong: "長すぎる船",
  surplus: "多すぎる船",
  bent: "曲がった船",
  touching: "くっついた船",
} as const satisfies Record<FleetPuzzleExampleViolation, string>;

function renderLayers(texts: readonly string[], shownText: string) {
  return (
    <HowToPlayCaptionLayers
      layers={texts.map((text) => ({
        id: text,
        shown: text === shownText,
        content: text,
      }))}
    />
  );
}

function renderLineCaption(
  { board, marks }: FleetPuzzleFigureState,
  line: FleetPuzzleLine,
  filled: boolean,
) {
  const state = getFleetPuzzleClueState(board, marks, line);
  return (
    <HowToPlayVerdict
      verdict={state === "exact" ? "allowed" : "disallowed"}
      labels={{
        allowed: filled ? "海になった" : "海になる",
        disallowed: state === "over" ? "船が多い" : "船が足りない",
      }}
    />
  );
}

function renderCaption(
  caption: FleetPuzzleExampleCaption,
  state: FleetPuzzleFigureState,
  { clueBandShown, filled }: { clueBandShown: boolean; filled: boolean },
): ReactNode {
  const rule = caption.kind === "rule" ? caption.rule : undefined;
  const violation = findFleetPuzzleExampleOtherViolation(state, {
    rule,
    clueBandShown,
  });
  const reason = violation === null ? undefined : violationReasons[violation];
  const reasons = Object.values(violationReasons);
  switch (caption.kind) {
    case "rule": {
      const ownViolation =
        caption.rule === "fleet"
          ? findFleetPuzzleExampleOtherViolation(state, { clueBandShown })
          : null;
      return (
        <HowToPlayVerdict
          verdict={judgeFleetPuzzleExample(state, caption.rule)}
          labels={ruleLabels[caption.rule]}
          reason={reason}
          ruleReason={
            ownViolation === null ? undefined : violationReasons[ownViolation]
          }
        />
      );
    }
    case "fact": {
      const { text, emptiedText = text } = caption;
      const emptied = state.marks.every((mark) => mark === null);
      return renderLayers(
        [...new Set([text, emptiedText, ...reasons])],
        reason ?? (emptied ? emptiedText : text),
      );
    }
    case "forming": {
      const texts = ["形はまだ決まらない", "船の形になった"] as const;
      const [undecided, formed] = texts;
      return renderLayers(
        [...texts, ...reasons],
        reason ?? (hasFleetPuzzleExampleFoundShip(state) ? formed : undecided),
      );
    }
    case "line":
      return renderLineCaption(state, caption.line, filled);
  }
}

function renderCellHint(
  hint: Exclude<FleetPuzzleExampleHint, { type: "press-line" }>,
  mark: FleetPuzzleMark,
) {
  const ground = mark === null ? "light" : "dark";
  return hint.type === "trace" ? (
    <TraceHint ground={ground} cellCount={hint.cellIndices.length} />
  ) : (
    <HowToPlayPressHint ground={ground} outline="square" pointer="center" />
  );
}

const clueHint = (
  <HowToPlayPressHint
    ground="light"
    frame="edge"
    outline="round"
    pointer="outside-corner"
  />
);

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const { clueBandShown = false, move } = example;
  const touchable = useTouchableExample(example);
  const { board, marks, settledMarks, operation } = touchable;
  const hint = findFleetPuzzleExampleHint(example, marks, operation);
  const cellOverlays = new Map<number, ReactNode>();
  if (hint !== null && hint.type !== "press-line") {
    const [hintedCell = 0] = hint.cellIndices;
    cellOverlays.set(
      hintedCell,
      renderCellHint(hint, marks[hintedCell] ?? null),
    );
  }

  return (
    <HowToPlayExample
      figure={
        <HowToPlayFigure
          view={createFleetPuzzleBoardView(
            board,
            touchable.shownMarks,
            settledMarks,
          )}
          size="example"
          clueBandShown={clueBandShown}
          fleetListShown={caption.kind === "rule" && caption.rule === "fleet"}
          operation={operation}
          cellOverlays={cellOverlays}
          clueOverlay={
            hint?.type === "press-line"
              ? { line: hint.line, overlay: clueHint }
              : null
          }
          touchTraceCells={move?.type === "trace" ? move.cellIndices : []}
          input={{
            onTraceStroke: touchable.traceStroke,
            onEndStroke: touchable.endStroke,
            onCancelStroke: touchable.cancelStroke,
            onPressClue: touchable.pressLine,
          }}
        />
      }
      caption={renderCaption(
        caption,
        { board, marks: settledMarks },
        {
          clueBandShown,
          filled:
            caption.kind === "line" &&
            createFleetPuzzleBoardView(board, marks).lines.some(
              ({ line, fillable }) =>
                line.axis === caption.line.axis &&
                line.index === caption.line.index &&
                !fillable,
            ),
        },
      )}
    />
  );
}
