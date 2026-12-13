import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import { HowToPlayMarkLegend } from "@/components/HowToPlayMarkLegend";
import type { HowToPlayPressHintGesture } from "@/components/HowToPlayPressHint";
import { HowToPlayVerdict } from "@/components/HowToPlayVerdict";
import type { MinesweeperInputMode } from "@/games/minesweeper/ui/board/MinesweeperBoard";
import {
  findMinesweeperExampleNextMove,
  isMinesweeperExampleCleared,
  judgeMinesweeperExampleCandidates,
} from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/example-board";
import type { MinesweeperHowToPlayExample } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/HowToPlayBoard";

import { ModeToggle } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/TouchableExample/ModeToggle";
import { useTouchableExample } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog/TouchableExample/use-touchable-example";

type MinesweeperExampleCaption = "candidates" | "completion" | "none";

type TouchableExampleProps = {
  example: MinesweeperHowToPlayExample;
  caption?: MinesweeperExampleCaption;
  showsMineCount?: boolean;
  showsModeToggle?: boolean;
  initialMode?: MinesweeperInputMode;
  hintPress?: HowToPlayPressHintGesture;
};

const completionLabels = { allowed: "完成", disallowed: "未完成" };

/** 札の意味。開く手の答えではなく、マスに地雷があるかで言う（「✕ 踏む」は「ここを踏め」と読めるため）。 */
const candidateLabels = { allowed: "地雷なし", disallowed: "地雷あり" };

export function TouchableExample({
  example: definition,
  caption = "none",
  showsMineCount = false,
  showsModeToggle = false,
  initialMode,
  hintPress = "press",
}: TouchableExampleProps) {
  const { example, mode, changeMode, revealCell, toggleFlag, chordCell } =
    useTouchableExample(definition.rows, initialMode);
  const cleared = isMinesweeperExampleCleared(example);
  const nextMove = findMinesweeperExampleNextMove(example, definition.moves);
  const togglesFirst =
    showsModeToggle && nextMove?.action === "flag" && mode === "reveal";
  const hint =
    nextMove === null || togglesFirst
      ? null
      : { cellIndex: nextMove.cellIndex, press: hintPress };
  const candidates =
    caption === "candidates"
      ? judgeMinesweeperExampleCandidates(example)
      : undefined;

  const board = (
    <HowToPlayBoard
      example={example}
      size="example"
      mode={mode}
      candidates={candidates}
      hint={hint}
      interactionDisabled={cleared}
      onRevealCell={revealCell}
      onToggleFlag={toggleFlag}
      onChordCell={chordCell}
    />
  );

  return (
    <HowToPlayExample
      figure={
        showsModeToggle ? (
          <span className="flex flex-col items-end gap-2">
            <ModeToggle
              mode={mode}
              hinted={togglesFirst}
              onChange={changeMode}
            />
            {board}
          </span>
        ) : showsMineCount ? (
          <span className="flex flex-col items-center gap-2">
            <span className="whitespace-nowrap text-muted-foreground tabular-nums">
              {`地雷 ${example.board.mineCellIndices.length}`}
            </span>
            {board}
          </span>
        ) : (
          board
        )
      }
      caption={
        caption === "candidates" && candidates !== undefined ? (
          <HowToPlayCaptionLayers
            layers={[
              {
                id: "legend",
                shown: !cleared,
                content: (
                  <HowToPlayMarkLegend
                    labels={candidateLabels}
                    shownMarks={{
                      allowed: [...candidates.values()].includes("safe"),
                      disallowed: [...candidates.values()].includes("mine"),
                    }}
                  />
                ),
              },
              {
                id: "cleared",
                shown: cleared,
                content: (
                  <HowToPlayVerdict
                    verdict="allowed"
                    labels={completionLabels}
                  />
                ),
              },
            ]}
          />
        ) : caption === "completion" ? (
          <HowToPlayVerdict
            verdict={cleared ? "allowed" : "incomplete"}
            labels={completionLabels}
          />
        ) : undefined
      }
    />
  );
}
