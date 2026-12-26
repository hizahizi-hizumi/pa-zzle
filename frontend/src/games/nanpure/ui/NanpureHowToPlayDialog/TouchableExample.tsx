import { HowToPlayExample } from "@/components/HowToPlayExample";
import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  getNanpureExampleMarks,
  judgeNanpureExampleUnit,
  listNanpureExampleConflictKinds,
  listNanpureExampleOtherConflictKinds,
} from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-board";
import type { NanpureExampleGroupState } from "@/games/nanpure/ui/NanpureHowToPlayDialog/example-group";
import type { NanpureHowToPlayExample } from "@/games/nanpure/ui/NanpureHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/nanpure/ui/NanpureHowToPlayDialog/HowToPlayBoard";
import { GivenVerdictCaption } from "@/games/nanpure/ui/NanpureHowToPlayDialog/TouchableExample/GivenVerdictCaption";
import { InputControls } from "@/games/nanpure/ui/NanpureHowToPlayDialog/TouchableExample/InputControls";
import { UnitVerdictCaption } from "@/games/nanpure/ui/NanpureHowToPlayDialog/TouchableExample/UnitVerdictCaption";
import { useTouchableExample } from "@/games/nanpure/ui/NanpureHowToPlayDialog/use-touchable-example";
import { nanpureGroundDesign } from "@/games/nanpure/ui/nanpure-ground-design";
import { listNanpurePickedDigits } from "@/games/nanpure/ui/play/picked-digits";
import { cn } from "@/lib/utils";

type TouchableExampleCaption = "unit" | "given";

type TouchableExampleProps = {
  example: NanpureHowToPlayExample;
  caption?: TouchableExampleCaption;
};

/** ゴールの盤面と見比べても同じ物に見える大きさにする。 */
const figureCellSizeClassName =
  "[--nanpure-figure-cell:min(40px,calc(100cqw/9))] lg:[--nanpure-figure-cell:52px] [--how-to-play-unit:var(--nanpure-figure-cell)]";

function listExamplePickedDigits({
  sessions,
  selection,
  notesMode,
}: NanpureExampleGroupState) {
  const session = selection === null ? undefined : sessions[selection.board];
  if (selection === null || session === undefined) {
    return [];
  }
  const { cellIndex } = selection;
  return listNanpurePickedDigits({
    notesMode,
    answer:
      session.problem.clues[cellIndex] === null
        ? (session.puzzleState[cellIndex] ?? null)
        : null,
    notes: session.notes[cellIndex] ?? [],
  });
}

export function TouchableExample({ example, caption }: TouchableExampleProps) {
  const {
    state,
    availability,
    hint,
    selectCell,
    inputDigit,
    erase,
    toggleNotesMode,
  } = useTouchableExample(example.boards, example.hints);
  const pickedDigits = listExamplePickedDigits(state);

  return (
    <>
      {example.boards.map((definition, boardIndex) => {
        const session = state.sessions[boardIndex];
        if (session === undefined) {
          return null;
        }
        const selectedCellIndex =
          state.selection?.board === boardIndex
            ? state.selection.cellIndex
            : null;
        const marks = getNanpureExampleMarks(session);
        return (
          <HowToPlayExample
            // biome-ignore lint/suspicious/noArrayIndexKey: 面の中の盤面は、並び順そのものが識別になる
            key={boardIndex}
            figure={
              <span
                {...getPlaySceneAttributes(nanpureGroundDesign)}
                className={cn("flex", figureCellSizeClassName)}
              >
                <HowToPlayBoard
                  region={definition.region}
                  board={session.puzzleState}
                  clues={session.problem.clues}
                  notes={session.notes}
                  selectedCellIndex={selectedCellIndex}
                  conflictCellIndices={marks.conflictCellIndices}
                  mistakeCellIndices={marks.mistakeCellIndices}
                  hintedCellIndex={
                    hint?.kind === "cell" && hint.board === boardIndex
                      ? hint.cellIndex
                      : null
                  }
                  onSelectCell={(cellIndex) =>
                    selectCell(boardIndex, cellIndex)
                  }
                />
              </span>
            }
            caption={
              caption === "unit" ? (
                <UnitVerdictCaption
                  verdict={judgeNanpureExampleUnit(session, definition.region)}
                  otherConflictKinds={listNanpureExampleOtherConflictKinds(
                    session,
                    definition.region,
                  )}
                />
              ) : caption === "given" ? (
                <GivenVerdictCaption
                  changeable={
                    selectedCellIndex === null
                      ? hint?.kind === "cell" &&
                        session.problem.clues[hint.cellIndex] === null
                      : session.problem.clues[selectedCellIndex] === null
                  }
                  conflictKinds={listNanpureExampleConflictKinds(
                    session,
                    definition.region,
                  )}
                />
              ) : undefined
            }
          />
        );
      })}
      {/* 元に戻すボタンの置き場所を決める際に入力段も計測できるよう、面の直下に置く。 */}
      <div
        {...getPlaySceneAttributes(nanpureGroundDesign)}
        className={cn(
          "flex w-full basis-full justify-center",
          figureCellSizeClassName,
          // 言葉の無い例では、盤面と入力の段の間を、本番の盤面と入力の段の間に近づける。
          caption === undefined && "-mt-6",
        )}
      >
        <InputControls
          controls={example.controls}
          availability={availability}
          notesMode={state.notesMode}
          pickedDigits={pickedDigits}
          hint={hint}
          onInputDigit={inputDigit}
          onErase={erase}
          onToggleNotesMode={toggleNotesMode}
        />
      </div>
    </>
  );
}
