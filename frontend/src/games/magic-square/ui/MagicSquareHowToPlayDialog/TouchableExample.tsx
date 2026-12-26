import type { CSSProperties } from "react";

import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import {
  HowToPlayVerdictMark,
  type HowToPlayVerdictMarkKind,
} from "@/components/HowToPlayVerdictMark";
import { PlayToolButton } from "@/components/PlayToolButton";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { UndoButton } from "@/components/UndoButton";
import {
  findMagicSquareMemoRejection,
  isMagicSquareGivenCell,
  MAGIC_SQUARE_MEMO_CAPACITY,
  type MagicSquareValueState,
} from "@/games/magic-square/puzzle/rules";
import {
  getMagicSquareFrameUnits,
  type MagicSquareBoardRegion,
} from "@/games/magic-square/ui/board/board-layout";
import {
  ExampleBoard,
  getMagicSquareExampleWidth,
  MAGIC_SQUARE_EXAMPLE_PAD_WIDTH,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/ExampleBoard";
import {
  getMagicSquareExampleCellIndex,
  judgeMagicSquareExampleCell,
  judgeMagicSquareExampleRow,
  MAGIC_SQUARE_EXAMPLE_SIZE,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-board";
import type { MagicSquareExampleGroupState } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/example-hint";
import type { MagicSquareHowToPlayExample } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/figure-boards";
import {
  magicSquareCellHintPlacement,
  magicSquareControlHintPlacement,
} from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/press-hint-placement";
import { CornerVerdictMark } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/TouchableExample/CornerVerdictMark";
import { useTouchableExample } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog/use-touchable-example";
import { MagicSquareNumberPad } from "@/games/magic-square/ui/MagicSquareNumberPad";
import { magicSquareGroundDesign } from "@/games/magic-square/ui/magic-square-ground-design";
import { splitMagicSquareRejection } from "@/games/magic-square/ui/magic-square-rejection";
import { MEMO_INPUT_LABEL } from "@/games/play-vocabulary";

type TouchableExampleCaption = "line" | "given" | "used-values" | "memo";

type TouchableExampleProps = {
  example: MagicSquareHowToPlayExample;
  caption?: TouchableExampleCaption;

  startState?: MagicSquareExampleGroupState;
};

const shapeLabels = { allowed: "そろう", disallowed: "そろわない" };
const givenLabels = { allowed: "変えられる", disallowed: "変えられない" };

const valueLabels = { allowed: "まだ置ける", disallowed: "もう置いてある" };

const valueUnitStyle = {
  "--how-to-play-unit": "2.75rem",
} as CSSProperties;

/** 数字にも、下の縁に出る操作の手がかりにも重ねないため、印をマスの角に置く。 */
const cellMarkStyle = {
  width: "12px",
  height: "12px",
  top: "2px",
  right: "2px",
} as const satisfies CSSProperties;

const valueMarkStyle = {
  width: "12px",
  height: "12px",
  top: "2px",
  right: "2px",
} as const satisfies CSSProperties;

function listRegionCellIndexes(region: MagicSquareBoardRegion): number[] {
  return Array.from({ length: region.rowCount }, (_, rowOffset) =>
    Array.from({ length: region.columnCount }, (_, columnOffset) =>
      getMagicSquareExampleCellIndex([
        region.row + rowOffset,
        region.column + columnOffset,
      ]),
    ),
  ).flat();
}

const valueVerdicts = {
  available: "allowed",
  used: "disallowed",
  selected: null,
} as const satisfies Record<
  MagicSquareValueState,
  HowToPlayVerdictMarkKind | null
>;

export function TouchableExample({
  example,
  caption,
  startState,
}: TouchableExampleProps) {
  const {
    state,
    valueStatesFor,
    hint,
    operation,
    operationBoard,
    cleared,
    canUndoFor,
    selectCell,
    enterValue,
    toggleMemoInput,
    undo,
  } = useTouchableExample(example.boards, example.hints, startState);
  const rejection = splitMagicSquareRejection(operation);
  const columns = Math.max(
    ...example.boards.map(
      ({ region }) =>
        getMagicSquareFrameUnits(MAGIC_SQUARE_EXAMPLE_SIZE, region).columns,
    ),
  );
  const boardWidth = getMagicSquareExampleWidth(columns);

  return (
    <>
      {example.boards.map((definition, boardIndex) => {
        const session = state.sessions[boardIndex];
        if (session === undefined) {
          return null;
        }
        const valueStates = valueStatesFor(boardIndex);
        const boardRejection =
          operationBoard === boardIndex
            ? rejection
            : { cell: null, value: null };
        const hintedCellIndex =
          hint?.kind === "cell" && hint.board === boardIndex
            ? hint.cellIndex
            : null;
        const hintedValue =
          hint?.kind === "value" && hint.board === boardIndex
            ? hint.value
            : null;
        const row = judgeMagicSquareExampleRow(session, definition.region);
        const cellMarks =
          caption === "given"
            ? listRegionCellIndexes(definition.region).flatMap((cellIndex) => {
                const verdict = judgeMagicSquareExampleCell(session, cellIndex);
                return verdict === null ? [] : [{ cellIndex, verdict }];
              })
            : [];
        const valueMarks =
          caption === "used-values"
            ? valueStates.map((valueState) => valueVerdicts[valueState])
            : [];
        const rejectedCellIndex =
          operation?.type === "rejected" && operationBoard === boardIndex
            ? operation.cellIndex
            : null;
        const givenRejected =
          (caption === "given" || caption === "used-values") &&
          rejectedCellIndex !== null &&
          isMagicSquareGivenCell(session.problem.givens, rejectedCellIndex);
        const memoRejection =
          caption === "memo" &&
          rejectedCellIndex !== null &&
          operation !== null &&
          state.inputMode === "memo"
            ? findMagicSquareMemoRejection(
                session.problem.givens,
                session.puzzleState,
                rejectedCellIndex,
                operation.value,
              )
            : null;
        const undoButton = example.controls.includes("undo") ? (
          <UndoButton
            disabled={!canUndoFor(boardIndex)}
            onUndo={() => undo(boardIndex)}
          />
        ) : null;
        const memoToggle = example.controls.includes("memo") ? (
          <PlayToolButton
            active={state.inputMode === "memo"}
            disabled={cleared}
            onClick={toggleMemoInput}
            overlay={
              hint?.kind === "memo" ? (
                <HowToPlayPressHint {...magicSquareControlHintPlacement} />
              ) : null
            }
          >
            {MEMO_INPUT_LABEL}
          </PlayToolButton>
        ) : null;
        return (
          <HowToPlayExample
            // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の盤面は、並び順そのものが識別になる
            key={boardIndex}
            figure={
              <div
                {...getPlaySceneAttributes(magicSquareGroundDesign)}
                className="flex flex-col items-center"
              >
                <ExampleBoard
                  session={session}
                  region={definition.region}
                  selectedCellIndex={session.selectedCellIndex}
                  width={boardWidth}
                  rejection={boardRejection.cell}
                  onSelectCell={(cellIndex) =>
                    selectCell(boardIndex, cellIndex)
                  }
                  renderCellOverlay={(cellIndex) => {
                    const mark = cellMarks.find(
                      (cellMark) => cellMark.cellIndex === cellIndex,
                    );
                    if (cellIndex !== hintedCellIndex && mark === undefined) {
                      return null;
                    }
                    return (
                      <span className="pointer-events-none absolute inset-0 rounded-[inherit] [container-type:size]">
                        {mark !== undefined ? (
                          <CornerVerdictMark
                            verdict={mark.verdict}
                            style={cellMarkStyle}
                          />
                        ) : null}
                        {cellIndex === hintedCellIndex ? (
                          <HowToPlayPressHint
                            {...magicSquareCellHintPlacement}
                          />
                        ) : null}
                      </span>
                    );
                  }}
                />
                <div style={{ width: MAGIC_SQUARE_EXAMPLE_PAD_WIDTH }}>
                  <MagicSquareNumberPad
                    size={MAGIC_SQUARE_EXAMPLE_SIZE}
                    valueStates={valueStates}
                    interactionDisabled={cleared}
                    rejection={boardRejection.value}
                    onEnterValue={(value) => enterValue(boardIndex, value)}
                    undoButton={undoButton}
                    memoToggle={memoToggle}
                    renderValueOverlay={(value) => {
                      const verdict = valueMarks[value - 1] ?? null;
                      if (verdict === null && value !== hintedValue) {
                        return null;
                      }
                      return (
                        <span
                          className="pointer-events-none absolute inset-0 [container-type:size]"
                          style={valueUnitStyle}
                        >
                          {verdict !== null ? (
                            <CornerVerdictMark
                              verdict={verdict}
                              style={valueMarkStyle}
                            />
                          ) : null}
                          {value === hintedValue ? (
                            <HowToPlayPressHint
                              {...magicSquareCellHintPlacement}
                            />
                          ) : null}
                        </span>
                      );
                    }}
                  />
                </div>
              </div>
            }
            caption={
              caption === "line" ? (
                <HowToPlayVerdict
                  verdict={row.verdict}
                  labels={shapeLabels}
                  ruleReason={row.reason ?? undefined}
                />
              ) : caption === "given" || caption === "used-values" ? (
                <HowToPlayCaptionLayers
                  layers={[
                    {
                      id: "legend",
                      shown: !givenRejected,
                      content:
                        caption === "given" ? (
                          <HowToPlayMarkLegend
                            labels={givenLabels}
                            shownMarks={{
                              allowed: cellMarks.some(
                                ({ verdict }) => verdict === "allowed",
                              ),
                              disallowed: cellMarks.some(
                                ({ verdict }) => verdict === "disallowed",
                              ),
                            }}
                          />
                        ) : (
                          <HowToPlayMarkLegend
                            labels={valueLabels}
                            shownMarks={{
                              allowed: valueMarks.includes("allowed"),
                              disallowed: valueMarks.includes("disallowed"),
                            }}
                          />
                        ),
                    },
                    {
                      id: "given-rejected",
                      shown: givenRejected,
                      content: (
                        <HowToPlayVerdictLine
                          mark={<HowToPlayVerdictMark verdict="disallowed" />}
                        >
                          最初から置いてある数
                        </HowToPlayVerdictLine>
                      ),
                    },
                  ]}
                />
              ) : caption === "memo" ? (
                <HowToPlayCaptionLayers
                  layers={[
                    {
                      id: "memo-full",
                      shown: memoRejection === "full",
                      content: (
                        <HowToPlayVerdictLine
                          mark={<HowToPlayVerdictMark verdict="disallowed" />}
                        >
                          {`メモは${MAGIC_SQUARE_MEMO_CAPACITY}つまで`}
                        </HowToPlayVerdictLine>
                      ),
                    },
                    {
                      id: "memo-not-empty-cell",
                      shown: memoRejection === "not-empty-cell",
                      content: (
                        <HowToPlayVerdictLine
                          mark={<HowToPlayVerdictMark verdict="disallowed" />}
                        >
                          メモは空いたマスだけ
                        </HowToPlayVerdictLine>
                      ),
                    },
                  ]}
                />
              ) : undefined
            }
          />
        );
      })}
    </>
  );
}
