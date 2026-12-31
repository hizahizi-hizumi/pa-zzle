import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayCaptionLayers } from "@/components/HowToPlayCaptionLayers";
import { HowToPlayExample } from "@/components/HowToPlayExample";
import {
  HowToPlayVerdict,
  type HowToPlayVerdictLabels,
} from "@/components/HowToPlayVerdict";
import { HowToPlayVerdictLine } from "@/components/HowToPlayVerdictLine";
import { getPlaySceneAttributes } from "@/components/play-scene";
import {
  getReflectionInventoryPieceCount,
  type ReflectionBoard as ReflectionBoardState,
} from "@/games/reflection/puzzle/board";
import {
  type ReflectionEntry,
  type ReflectionOutcome,
  traceReflectionLaser,
} from "@/games/reflection/puzzle/laser";
import { getReflectionSessionStock } from "@/games/reflection/session/session";
import type { ReflectionCue } from "@/games/reflection/ui/board/cue";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";
import { ReflectionOutcomeMark } from "@/games/reflection/ui/board/ReflectionOutcomeMark";
import {
  findReflectionExampleUnmatchedExitClue,
  getReflectionExampleHint,
  getReflectionExampleLaser,
  isReflectionExampleClueMatched,
  judgeReflectionExampleCompletion,
  listReflectionExampleClueMatches,
  listReflectionExampleReachableBoards,
  type ReflectionExampleBoard,
} from "@/games/reflection/ui/ReflectionHowToPlayDialog/example-board";
import type { ReflectionHowToPlayExample } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";
import {
  getReflectionFigureFrame,
  reflectionFigureUnitClassName,
} from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-size";
import { useTouchableExample } from "@/games/reflection/ui/ReflectionHowToPlayDialog/TouchableExample/use-touchable-example";
import { ReflectionStock } from "@/games/reflection/ui/ReflectionStock";
import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";
import { cn } from "@/lib/utils";

export type TouchableExampleCaption = "match" | "light" | "completion";

type TouchableExampleProps = {
  example: ReflectionHowToPlayExample;
  caption?: TouchableExampleCaption;
  initialBoard?: ReflectionExampleBoard;
};

const matchLabels: HowToPlayVerdictLabels = {
  allowed: "合う",
  disallowed: "合わない",
};

const completionLabels: HowToPlayVerdictLabels = {
  allowed: "完成",
  disallowed: "合わない数字がある",
};

const sideWords = {
  top: "上",
  right: "右",
  bottom: "下",
  left: "左",
} as const satisfies Record<ReflectionEntry["side"], string>;

function describeLight(
  board: ReflectionBoardState,
  entry: ReflectionEntry,
): { outcome: ReflectionOutcome; text: string } {
  const { outcome, distance, exit } = traceReflectionLaser(board, entry);
  const from = `${sideWords[entry.side]}から`;
  switch (outcome) {
    case "exit":
      return {
        outcome,
        text: `${from}${distance}マスで${exit === null ? "" : sideWords[exit.side]}へ出る`,
      };
    case "reflect":
      return { outcome, text: `${from}${distance}マスで戻る` };
    case "absorb":
      return { outcome, text: `${from}${distance}マス目で吸い込まれる` };
  }
}

/** 表示文の変化で幅が変わらないように、例で出しうる文を列挙しておく。 */
function listLightDescriptions(
  example: ReflectionHowToPlayExample,
): { outcome: ReflectionOutcome; text: string }[] {
  const descriptions = new Map<string, ReflectionOutcome>();
  for (const board of listReflectionExampleReachableBoards(example)) {
    for (const entry of example.visibleEntries ?? []) {
      const { outcome, text } = describeLight(board, entry);
      descriptions.set(text, outcome);
    }
  }
  return [...descriptions].map(([text, outcome]) => ({ outcome, text }));
}

function listCues(
  board: ReflectionExampleBoard,
  example: ReflectionHowToPlayExample,
): ReflectionCue[] {
  const hint = getReflectionExampleHint(board, example);
  return hint === null ? [] : [{ target: hint, kind: "hint" }];
}

export function TouchableExample({
  example,
  caption,
  initialBoard,
}: TouchableExampleProps) {
  const { board, progress, tap, removePiece, finishClearAnimation } =
    useTouchableExample(example, initialBoard);
  const { session } = board;
  const { puzzleState, problem, selection } = session;
  const stock = getReflectionSessionStock(session);
  const interactionDisabled = progress !== "playing";

  function renderCaptionContent() {
    const entry = session.laserEntry ?? example.focusEntry;
    switch (caption) {
      case undefined:
        return undefined;
      case "match": {
        if (entry === undefined) {
          return undefined;
        }
        const matched = isReflectionExampleClueMatched(board, entry);
        const exitClue = matched
          ? null
          : findReflectionExampleUnmatchedExitClue(board, entry);
        return (
          <HowToPlayVerdict
            verdict={matched ? "allowed" : "disallowed"}
            labels={matchLabels}
            ruleReason={
              exitClue === null
                ? undefined
                : `出た先の数字は${exitClue.distance}`
            }
          />
        );
      }
      case "light": {
        if (entry === undefined) {
          return undefined;
        }
        const { text: shownText } = describeLight(puzzleState, entry);
        return (
          <HowToPlayCaptionLayers
            layers={listLightDescriptions(example).map(({ outcome, text }) => ({
              id: text,
              shown: text === shownText,
              content: (
                <HowToPlayVerdictLine
                  mark={
                    <span className="flex size-3 text-play-given">
                      <ReflectionOutcomeMark outcome={outcome} />
                    </span>
                  }
                >
                  {text}
                </HowToPlayVerdictLine>
              ),
            }))}
          />
        );
      }
      case "completion": {
        const completion = judgeReflectionExampleCompletion(board);
        return (
          <HowToPlayVerdict
            verdict={
              completion === "solved"
                ? "allowed"
                : completion === "unsolved"
                  ? "disallowed"
                  : "incomplete"
            }
            labels={completionLabels}
          />
        );
      }
    }
  }

  const captionContent = renderCaptionContent();
  const frame = getReflectionFigureFrame(problem.size, example.visibleEntries);
  const cues = listCues(board, example);
  return (
    // マスの大きさは CSS 変数で渡すので、箱を作らずに中の例へ渡し、例を並べる面の並びを変えない。
    <div
      {...getPlaySceneAttributes(reflectionGroundDesign)}
      className={cn("contents", reflectionFigureUnitClassName)}
    >
      <HowToPlayExample
        figure={
          <BoardClearAnimation
            active={progress === "clearing"}
            onComplete={finishClearAnimation}
          >
            <div className="flex flex-col items-center gap-3.5">
              <div className="relative" style={frame.frame}>
                <div className="absolute" style={frame.board}>
                  <ReflectionBoard
                    board={puzzleState}
                    clues={problem.clues}
                    clueMatches={listReflectionExampleClueMatches(board)}
                    selection={selection}
                    laser={getReflectionExampleLaser(board)}
                    interactionDisabled={interactionDisabled}
                    completed={interactionDisabled}
                    allPiecesPlaced={
                      getReflectionInventoryPieceCount(stock) === 0
                    }
                    onSelectCell={(cellIndex) =>
                      tap({ type: "cell", cellIndex })
                    }
                    onSelectClue={(entry) => tap({ type: "clue", entry })}
                    onRemovePiece={removePiece}
                    cues={cues}
                    visibleEntries={example.visibleEntries}
                  />
                </div>
              </div>
              {example.showsStock ? (
                <div className="h-11 w-full">
                  <ReflectionStock
                    inventory={problem.inventory}
                    stock={stock}
                    selection={selection}
                    selectedBoardPiece={
                      selection?.type === "cell"
                        ? (puzzleState.cells[selection.cellIndex] ?? null)
                        : null
                    }
                    disabled={interactionDisabled}
                    completed={interactionDisabled}
                    onSelectStockPiece={(piece) =>
                      tap({ type: "stock", piece })
                    }
                    cues={cues}
                  />
                </div>
              ) : null}
            </div>
          </BoardClearAnimation>
        }
        caption={captionContent}
      />
    </div>
  );
}

export const _private = { describeLight };
